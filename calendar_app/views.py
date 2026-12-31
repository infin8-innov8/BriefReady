"""JSON endpoints for shared calendars, memberships, and events."""

import json
import uuid
from datetime import timezone as dt_timezone

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Count
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from BriefReady.models import AuthToken

from .models import Calendar, CalendarMembership, Event, generate_invite_token


def _json(payload, status=200):
    response = JsonResponse(payload, status=status)
    response['Cache-Control'] = 'no-store'
    return response


def _error(message, status=400, fields=None):
    payload = {'error': message}
    if fields:
        payload['fields'] = fields
    return _json(payload, status=status)


def _parse_json_body(request):
    raw = request.body.decode('utf-8') if request.body else '{}'
    try:
        payload = json.loads(raw or '{}')
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, _error('Invalid JSON request body.', 400)
    if not isinstance(payload, dict):
        return None, _error('Request body must be a JSON object.', 400)
    return payload, None


def _bearer_token(request):
    header = request.headers.get('Authorization', '')
    scheme, _, token = header.partition(' ')
    if scheme.lower() != 'bearer' or not token.strip():
        return ''
    return token.strip()


def _require_auth(request):
    token = AuthToken.resolve(_bearer_token(request))
    if token is None:
        return None, _error('Sign in to continue.', 401)
    return token.user, None


def _display_name(user):
    return user.get_full_name().strip() or user.email


def _iso(value):
    return value.isoformat() if value else None


def _accepted_memberships(user):
    return CalendarMembership.objects.filter(
        user=user,
        status=CalendarMembership.STATUS_ACCEPTED,
    ).select_related('calendar')


def _roles_for_user(user):
    return {membership.calendar_id: membership.role for membership in _accepted_memberships(user)}


def _require_membership(user, calendar_id, roles=None):
    try:
        calendar_uuid = uuid.UUID(str(calendar_id))
    except (ValueError, TypeError, AttributeError):
        return None, _error('Calendar not found.', 404)
    membership = (
        CalendarMembership.objects.filter(
            calendar_id=calendar_uuid,
            user=user,
            status=CalendarMembership.STATUS_ACCEPTED,
        )
        .select_related('calendar')
        .first()
    )
    if membership is None:
        return None, _error('Calendar not found.', 404)
    if roles is not None and membership.role not in roles:
        return None, _error('You do not have permission to do that.', 403)
    return membership, None


def _serialize_calendar(calendar, role=None, member_count=None):
    if member_count is None:
        member_count = calendar.memberships.count()
    return {
        'id': str(calendar.id),
        'name': calendar.name,
        'description': calendar.description,
        'color': calendar.color,
        'role': role,
        'memberCount': member_count,
        'ownerEmail': calendar.owner.email,
        'created_at': _iso(calendar.created_at),
        'updated_at': _iso(calendar.updated_at),
    }


def _serialize_membership(membership):
    invite_url = None
    if membership.status == CalendarMembership.STATUS_PENDING and membership.invite_token:
        invite_url = f'{settings.FRONTEND_URL}/calendar/invite/{membership.invite_token}'
    user_name = ''
    if membership.user_id and membership.user is not None:
        user_name = _display_name(membership.user)
    return {
        'id': str(membership.id),
        'email': membership.email,
        'role': membership.role,
        'status': membership.status,
        'userId': str(membership.user_id) if membership.user_id else None,
        'userName': user_name,
        'inviteUrl': invite_url,
        'created_at': _iso(membership.created_at),
        'responded_at': _iso(membership.responded_at),
    }


def _serialize_pending_invite(invite):
    return {
        'id': str(invite.id),
        'calendarId': str(invite.calendar_id),
        'calendarName': invite.calendar.name,
        'email': invite.email,
        'role': invite.role,
        'status': invite.status,
        'inviteToken': invite.invite_token,
        'invitedByEmail': invite.invited_by.email if invite.invited_by else '',
        'created_at': _iso(invite.created_at),
    }


def _serialize_event(event, roles):
    return {
        'id': str(event.id),
        'calendar': str(event.calendar_id),
        'calendarName': event.calendar.name,
        'calendarColor': event.calendar.color,
        'calendarRole': roles.get(event.calendar_id),
        'title': event.title,
        'description': event.description,
        'location': event.location,
        'start': _iso(event.start_at),
        'end': _iso(event.end_at),
        'allDay': event.all_day,
        'created_at': _iso(event.created_at),
        'updated_at': _iso(event.updated_at),
    }


def _clean_calendar_name(value):
    if not isinstance(value, str):
        return None, 'Calendar name is required.'
    name = ' '.join(value.split()).strip()
    if not name:
        return None, 'Calendar name is required.'
    if len(name) > 120:
        return None, 'Calendar name must be 120 characters or fewer.'
    return name, None


def _validate_calendar_fields(payload, instance=None, partial=False):
    attrs = {}
    creating = instance is None
    if creating or 'name' in payload:
        name, error = _clean_calendar_name(payload.get('name'))
        if error:
            return None, _error(error, 400, {'name': [error]})
        attrs['name'] = name
    if 'description' in payload:
        description = payload.get('description')
        if description is None:
            description = ''
        if not isinstance(description, str):
            return None, _error('Description must be text.', 400, {'description': ['Description must be text.']})
        attrs['description'] = description
    if 'color' in payload:
        color = payload.get('color')
        if color not in dict(Calendar.COLOR_CHOICES):
            return None, _error('Invalid calendar color.', 400, {'color': ['Invalid calendar color.']})
        attrs['color'] = color
    return attrs, None


def _parse_datetime_value(value):
    if not isinstance(value, str) or not value.strip():
        return None
    parsed = parse_datetime(value.strip())
    if parsed is None:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt_timezone.utc)
    return parsed


def _validate_event_fields(payload, instance=None):
    attrs = {}
    creating = instance is None
    if creating or 'calendar' in payload:
        raw_calendar = payload.get('calendar')
        try:
            calendar_id = uuid.UUID(str(raw_calendar))
        except (ValueError, TypeError, AttributeError):
            return None, _error('Invalid calendar.', 400, {'calendar': ['Invalid calendar.']})
        calendar = Calendar.objects.filter(pk=calendar_id).first()
        if calendar is None:
            return None, _error('Invalid calendar.', 400, {'calendar': ['Invalid calendar.']})
        attrs['calendar'] = calendar

    if creating or 'title' in payload:
        title = payload.get('title')
        if not isinstance(title, str) or not title.strip():
            return None, _error('Event title is required.', 400, {'title': ['Event title is required.']})
        title = ' '.join(title.split()).strip()
        if len(title) > 200:
            return None, _error('Event title must be 200 characters or fewer.', 400, {'title': ['Event title must be 200 characters or fewer.']})
        attrs['title'] = title

    for field in ('description', 'location'):
        if field in payload:
            value = payload.get(field)
            if value is None:
                value = ''
            if not isinstance(value, str):
                return None, _error(f'{field.capitalize()} must be text.', 400, {field: [f'{field.capitalize()} must be text.']})
            if field == 'location' and len(value) > 200:
                return None, _error('Location must be 200 characters or fewer.', 400, {'location': ['Location must be 200 characters or fewer.']})
            attrs[field] = value

    start = getattr(instance, 'start_at', None)
    end = getattr(instance, 'end_at', None)
    if creating or 'start' in payload:
        start = _parse_datetime_value(payload.get('start'))
        if start is None:
            return None, _error('Enter a valid start date and time.', 400, {'start': ['Enter a valid start date and time.']})
        attrs['start_at'] = start
    if creating or 'end' in payload:
        end = _parse_datetime_value(payload.get('end'))
        if end is None:
            return None, _error('Enter a valid end date and time.', 400, {'end': ['Enter a valid end date and time.']})
        attrs['end_at'] = end
    if start is None or end is None:
        return None, _error('Start and end times are required.', 400)
    if end <= start:
        return None, _error('End must be after start.', 400, {'end': ['End must be after start.']})

    if 'allDay' in payload:
        all_day = payload.get('allDay')
        if not isinstance(all_day, bool):
            return None, _error('All-day must be true or false.', 400, {'allDay': ['All-day must be true or false.']})
        attrs['all_day'] = all_day
    elif creating:
        attrs['all_day'] = False

    return attrs, None


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def calendars(request):
    user, error = _require_auth(request)
    if error:
        return error

    if request.method == 'GET':
        memberships = list(_accepted_memberships(user))
        roles = {m.calendar_id: m.role for m in memberships}
        counts = {
            row['calendar_id']: row['total']
            for row in CalendarMembership.objects.filter(
                calendar_id__in=roles.keys(),
                status__in=[
                    CalendarMembership.STATUS_ACCEPTED,
                    CalendarMembership.STATUS_PENDING,
                ],
            )
            .values('calendar_id')
            .annotate(total=Count('id'))
        }
        calendars_list = [
            _serialize_calendar(m.calendar, role=roles[m.calendar_id], member_count=counts.get(m.calendar_id, 0))
            for m in memberships
        ]
        return _json({'calendars': calendars_list})

    payload, error = _parse_json_body(request)
    if error:
        return error
    attrs, error = _validate_calendar_fields(payload)
    if error:
        return error
    with transaction.atomic():
        calendar = Calendar.objects.create(owner=user, **attrs)
        CalendarMembership.objects.create(
            calendar=calendar,
            user=user,
            email=user.email,
            role=CalendarMembership.ROLE_OWNER,
            status=CalendarMembership.STATUS_ACCEPTED,
            responded_at=timezone.now(),
        )
    return _json(
        {'calendar': _serialize_calendar(calendar, role=CalendarMembership.ROLE_OWNER, member_count=1)},
        status=201,
    )


@csrf_exempt
@require_http_methods(['GET', 'PATCH', 'DELETE'])
def calendar_detail(request, pk):
    user, error = _require_auth(request)
    if error:
        return error

    if request.method == 'GET':
        membership, error = _require_membership(user, pk)
        if error:
            return error
        calendar = membership.calendar
        return _json(
            {
                'calendar': _serialize_calendar(
                    calendar,
                    role=membership.role,
                    member_count=calendar.memberships.count(),
                )
            }
        )

    if request.method == 'PATCH':
        membership, error = _require_membership(user, pk, roles={CalendarMembership.ROLE_OWNER})
        if error:
            return error
        payload, error = _parse_json_body(request)
        if error:
            return error
        attrs, error = _validate_calendar_fields(payload, instance=membership.calendar, partial=True)
        if error:
            return error
        calendar = membership.calendar
        for field, value in attrs.items():
            setattr(calendar, field, value)
        calendar.save()
        return _json(
            {
                'calendar': _serialize_calendar(
                    calendar,
                    role=CalendarMembership.ROLE_OWNER,
                    member_count=calendar.memberships.count(),
                )
            }
        )

    membership, error = _require_membership(user, pk, roles={CalendarMembership.ROLE_OWNER})
    if error:
        return error
    membership.calendar.delete()
    return HttpResponse(status=204)


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def calendar_members(request, calendar_pk):
    user, error = _require_auth(request)
    if error:
        return error
    membership, error = _require_membership(user, calendar_pk)
    if error:
        return error

    if request.method == 'GET':
        members = (
            CalendarMembership.objects.filter(
                calendar_id=membership.calendar_id,
                status__in=[
                    CalendarMembership.STATUS_ACCEPTED,
                    CalendarMembership.STATUS_PENDING,
                ],
            )
            .select_related('user', 'calendar')
            .order_by('created_at')
        )
        return _json({'members': [_serialize_membership(member) for member in members]})

    if membership.role != CalendarMembership.ROLE_OWNER:
        return _error('You do not have permission to do that.', 403)
    payload, error = _parse_json_body(request)
    if error:
        return error
    raw_email = payload.get('email')
    if not isinstance(raw_email, str) or not raw_email.strip():
        return _error('Enter a valid email address.', 400, {'email': ['Enter a valid email address.']})
    email = raw_email.strip().lower()
    try:
        validate_email(email)
    except DjangoValidationError:
        return _error('Enter a valid email address.', 400, {'email': ['Enter a valid email address.']})
    role = payload.get('role', CalendarMembership.ROLE_VIEWER)
    if role not in {CalendarMembership.ROLE_EDITOR, CalendarMembership.ROLE_VIEWER}:
        return _error('Role must be editor or viewer.', 400, {'role': ['Role must be editor or viewer.']})

    calendar = membership.calendar
    existing = CalendarMembership.objects.filter(calendar=calendar, email=email).first()
    if existing is not None:
        if existing.status == CalendarMembership.STATUS_REVOKED:
            existing.role = role
            existing.status = CalendarMembership.STATUS_PENDING
            existing.user = None
            existing.invited_by = user
            existing.invite_token = generate_invite_token()
            existing.responded_at = None
            existing.save()
            return _json({'member': _serialize_membership(existing)}, status=201)
        message = (
            'This person is already a member.'
            if existing.status == CalendarMembership.STATUS_ACCEPTED
            else 'This email already has a pending invitation.'
        )
        return _error(message, 400)

    invite = CalendarMembership.objects.create(
        calendar=calendar,
        email=email,
        role=role,
        status=CalendarMembership.STATUS_PENDING,
        invite_token=generate_invite_token(),
        invited_by=user,
    )
    return _json({'member': _serialize_membership(invite)}, status=201)


@csrf_exempt
@require_http_methods(['PATCH', 'DELETE'])
def calendar_member_detail(request, calendar_pk, pk):
    user, error = _require_auth(request)
    if error:
        return error
    membership, error = _require_membership(user, calendar_pk, roles={CalendarMembership.ROLE_OWNER})
    if error:
        return error
    target = (
        CalendarMembership.objects.filter(calendar_id=membership.calendar_id, pk=pk)
        .select_related('user', 'calendar')
        .first()
    )
    if target is None:
        return _error('Member not found.', 404)

    if request.method == 'PATCH':
        if target.role == CalendarMembership.ROLE_OWNER:
            return _error('The calendar owner role cannot be changed.', 400)
        payload, error = _parse_json_body(request)
        if error:
            return error
        role = payload.get('role')
        if role not in {CalendarMembership.ROLE_EDITOR, CalendarMembership.ROLE_VIEWER}:
            return _error('Role must be editor or viewer.', 400, {'role': ['Role must be editor or viewer.']})
        target.role = role
        target.save(update_fields=['role'])
        return _json({'member': _serialize_membership(target)})

    if target.role == CalendarMembership.ROLE_OWNER:
        return _error('The calendar owner cannot be removed.', 400)
    target.delete()
    return HttpResponse(status=204)


@require_http_methods(['GET'])
def pending_invitations(request):
    user, error = _require_auth(request)
    if error:
        return error
    invites = (
        CalendarMembership.objects.filter(
            email__iexact=user.email,
            status=CalendarMembership.STATUS_PENDING,
        )
        .select_related('calendar', 'invited_by')
        .order_by('created_at')
    )
    return _json({'invitations': [_serialize_pending_invite(invite) for invite in invites]})


@require_http_methods(['GET'])
def invitation_detail(request, token):
    invite = (
        CalendarMembership.objects.filter(
            invite_token=token,
            status=CalendarMembership.STATUS_PENDING,
        )
        .select_related('calendar', 'invited_by')
        .first()
    )
    if invite is None:
        return _error('This invitation is invalid or has already been used.', 404)
    return _json(
        {
            'invitation': {
                'calendarName': invite.calendar.name,
                'role': invite.role,
                'email': invite.email,
                'invitedByEmail': invite.invited_by.email if invite.invited_by else '',
            }
        }
    )


def _find_pending_invite(token):
    return (
        CalendarMembership.objects.filter(
            invite_token=token,
            status=CalendarMembership.STATUS_PENDING,
        )
        .select_related('calendar')
        .first()
    )


@csrf_exempt
@require_POST
def invitation_accept(request, token):
    user, error = _require_auth(request)
    if error:
        return error
    invite = _find_pending_invite(token)
    if invite is None:
        return _error('This invitation is invalid or has already been used.', 404)
    if invite.email.lower() != (user.email or '').lower():
        return _error('This invitation was sent to a different email address.', 403)
    with transaction.atomic():
        invite.user = user
        invite.status = CalendarMembership.STATUS_ACCEPTED
        invite.invite_token = None
        invite.responded_at = timezone.now()
        try:
            invite.save(update_fields=['user', 'status', 'invite_token', 'responded_at'])
        except IntegrityError:
            return _error('You already have access to this calendar.', 400)
    calendar = invite.calendar
    return _json(
        {
            'message': 'Invitation accepted.',
            'calendar': _serialize_calendar(
                calendar,
                role=invite.role,
                member_count=calendar.memberships.count(),
            ),
        }
    )


@csrf_exempt
@require_POST
def invitation_decline(request, token):
    user, error = _require_auth(request)
    if error:
        return error
    invite = _find_pending_invite(token)
    if invite is None:
        return _error('This invitation is invalid or has already been used.', 404)
    if invite.email.lower() != (user.email or '').lower():
        return _error('This invitation was sent to a different email address.', 403)
    invite.status = CalendarMembership.STATUS_REVOKED
    invite.invite_token = None
    invite.responded_at = timezone.now()
    invite.save(update_fields=['status', 'invite_token', 'responded_at'])
    return _json({'message': 'Invitation declined.'})


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def events(request):
    user, error = _require_auth(request)
    if error:
        return error

    if request.method == 'GET':
        roles = _roles_for_user(user)
        if not roles:
            return _json({'events': []})
        calendar_filter = request.GET.get('calendar')
        if calendar_filter:
            try:
                calendar_uuid = uuid.UUID(calendar_filter)
            except (ValueError, TypeError, AttributeError):
                return _error('Invalid calendar id.', 400, {'calendar': ['Invalid calendar id.']})
            if calendar_uuid not in roles:
                return _error('Calendar not found.', 404)
            calendar_ids = [calendar_uuid]
        else:
            calendar_ids = list(roles.keys())

        queryset = Event.objects.filter(calendar_id__in=calendar_ids).select_related('calendar')
        start_raw = request.GET.get('start')
        end_raw = request.GET.get('end')
        if start_raw:
            start = _parse_datetime_value(start_raw)
            if start is None:
                return _error('start and end must be ISO 8601 datetimes.', 400)
            queryset = queryset.filter(end_at__gt=start)
        if end_raw:
            end = _parse_datetime_value(end_raw)
            if end is None:
                return _error('start and end must be ISO 8601 datetimes.', 400)
            queryset = queryset.filter(start_at__lt=end)
        events_list = list(queryset.order_by('start_at')[:2000])
        return _json({'events': [_serialize_event(event, roles) for event in events_list]})

    payload, error = _parse_json_body(request)
    if error:
        return error
    attrs, error = _validate_event_fields(payload)
    if error:
        return error
    calendar = attrs.pop('calendar')
    membership, error = _require_membership(
        user,
        calendar.id,
        roles={CalendarMembership.ROLE_OWNER, CalendarMembership.ROLE_EDITOR},
    )
    if error:
        return error
    event = Event.objects.create(calendar=calendar, created_by=user, **attrs)
    return _json(
        {'event': _serialize_event(event, {calendar.id: membership.role})},
        status=201,
    )


@csrf_exempt
@require_http_methods(['GET', 'PATCH', 'DELETE'])
def event_detail(request, pk):
    user, error = _require_auth(request)
    if error:
        return error
    event = Event.objects.select_related('calendar').filter(pk=pk).first()
    if event is None:
        return _error('Event not found.', 404)
    membership, error = _require_membership(user, event.calendar_id)
    if error:
        return error

    if request.method == 'GET':
        return _json({'event': _serialize_event(event, {event.calendar_id: membership.role})})

    if membership.role not in {CalendarMembership.ROLE_OWNER, CalendarMembership.ROLE_EDITOR}:
        return _error('You do not have permission to do that.', 403)

    if request.method == 'DELETE':
        event.delete()
        return HttpResponse(status=204)

    payload, error = _parse_json_body(request)
    if error:
        return error
    attrs, error = _validate_event_fields(payload, instance=event)
    if error:
        return error
    new_calendar = attrs.get('calendar')
    if new_calendar is not None and new_calendar.id != event.calendar_id:
        _, error = _require_membership(
            user,
            new_calendar.id,
            roles={CalendarMembership.ROLE_OWNER, CalendarMembership.ROLE_EDITOR},
        )
        if error:
            return error
    for field, value in attrs.items():
        setattr(event, field, value)
    event.save()
    roles = _roles_for_user(user)
    return _json({'event': _serialize_event(event, roles)})
