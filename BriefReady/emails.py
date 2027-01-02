"""Branded transactional emails for BriefReady."""

import logging
from email.mime.image import MIMEImage
from pathlib import Path

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.html import escape

logger = logging.getLogger(__name__)

BRAND_LOGO_PATH = (
    Path(__file__).resolve().parent / 'static' / 'emails' / 'briefready-logo.png'
)
BRAND_LOGO_CID = 'briefready-logo'
WELCOME_SUBJECT = 'Welcome to BriefReady — your account is ready'


def _display_name(user):
    return (user.first_name or '').strip() or 'there'


def _attach_inline_logo(message):
    """Attach the brand logo for inline display only, never as a file attachment."""
    logo = MIMEImage(BRAND_LOGO_PATH.read_bytes(), _subtype='png')
    logo.add_header('Content-ID', f'<{BRAND_LOGO_CID}>')
    # No filename parameter: Gmail otherwise displays the inline image as a
    # downloadable attachment beneath the message body.
    logo.add_header('Content-Disposition', 'inline')
    message.attach(logo)


def _branded_message(subject, text_body, html_body, recipient):
    message = EmailMultiAlternatives(
        subject,
        text_body,
        settings.DEFAULT_FROM_EMAIL,
        [recipient],
    )
    # Inline CID image in a multipart/related message so the logo appears even
    # when the recipient's mail client blocks remote images.
    message.mixed_subtype = 'related'
    message.attach_alternative(html_body, 'text/html')
    _attach_inline_logo(message)
    return message


def send_welcome_email(user):
    """Send the branded welcome email after a new account is verified."""
    context = {
        'name': _display_name(user),
        'frontend_url': settings.FRONTEND_URL,
        'year': timezone.now().year,
    }
    text_body = render_to_string('emails/welcome.txt', context)
    html_body = render_to_string('emails/welcome.html', context)
    message = _branded_message(WELCOME_SUBJECT, text_body, html_body, user.email)
    message.send(fail_silently=False)
    logger.info('Welcome email sent user_id=%s', user.id)


def _recipient_name(membership):
    if membership.user_id and membership.user is not None:
        return (membership.user.first_name or '').strip() or 'there'
    from django.contrib.auth import get_user_model

    account = (
        get_user_model()
        .objects.filter(email__iexact=membership.email)
        .only('first_name')
        .first()
    )
    return ((account.first_name or '').strip() if account else '') or 'there'


def send_calendar_invitation_email(membership, invited_by=None):
    """Email a calendar invitation with the branded inline logo."""
    from django.contrib.auth import get_user_model

    calendar = membership.calendar
    inviter = invited_by or membership.invited_by
    inviter_name = (
        (inviter.get_full_name().strip() if inviter is not None else '')
        or (inviter.email.strip() if inviter is not None and inviter.email else '')
        or 'A teammate'
    )
    inviter_email = (inviter.email or '').strip() if inviter is not None else ''
    inviter_label = (
        f'{inviter_name} ({inviter_email})'
        if inviter_email and inviter_email.lower() != inviter_name.lower()
        else inviter_name
    )
    role_label = membership.get_role_display()
    role_phrase = (
        'an editor' if membership.role == membership.ROLE_EDITOR else 'a viewer'
    )
    role_scope = (
        'As an editor, you can create and update events on this calendar.'
        if membership.role == membership.ROLE_EDITOR
        else 'As a viewer, you can see this calendar and its events.'
    )
    invite_url = (
        f"{settings.FRONTEND_URL.rstrip('/')}/calendar/invite/{membership.invite_token}"
    )
    account_exists = (
        get_user_model()
        .objects.filter(email__iexact=membership.email, is_active=True)
        .exists()
    )
    context = {
        'name': _recipient_name(membership),
        'calendar_name': calendar.name,
        'calendar_description': (calendar.description or '').strip(),
        'inviter_name': inviter_name,
        'inviter_email': inviter_email,
        'inviter_label': inviter_label,
        'role_label': role_label,
        'role_phrase': role_phrase,
        'role_scope': role_scope,
        'recipient_email': membership.email,
        'account_exists': account_exists,
        'invite_url': invite_url,
        'year': timezone.now().year,
    }
    subject = f'{inviter_label} added you as {role_phrase} to {calendar.name} on BriefReady'
    text_body = render_to_string('emails/calendar_invitation.txt', context)
    html_body = render_to_string('emails/calendar_invitation.html', context)
    message = _branded_message(subject, text_body, html_body, membership.email)
    message.send(fail_silently=False)
    logger.info(
        'Calendar invitation email sent membership_id=%s calendar_id=%s',
        membership.id,
        calendar.id,
    )


def send_calendar_invitation_response_email(membership, action, responded_by=None):
    """Notify the calendar host when an invited user accepts or declines."""
    calendar = membership.calendar
    recipient = membership.invited_by or getattr(calendar, 'owner', None)
    if recipient is None or not (recipient.email or '').strip():
        logger.info(
            'Calendar invitation response email skipped: no recipient membership_id=%s',
            membership.id,
        )
        return False
    if action not in {'accepted', 'declined'}:
        return False

    responder = responded_by or membership.user
    responder_name = ''
    responder_email = (membership.email or '').strip()
    if responder is not None:
        responder_name = (
            responder.get_full_name().strip()
            or (responder.first_name or '').strip()
        )
        responder_email = (responder.email or responder_email).strip()
    responder_label = (
        f'{responder_name} ({responder_email})'
        if responder_name and responder_email and responder_name.lower() != responder_email.lower()
        else responder_name or responder_email or 'An invited teammate'
    )
    role_phrase = (
        'an editor' if membership.role == membership.ROLE_EDITOR else 'a viewer'
    )
    calendar_url = f"{settings.FRONTEND_URL.rstrip('/')}/calendar"
    context = {
        'host_name': _display_name(recipient),
        'responder_label': responder_label,
        'calendar_name': calendar.name,
        'role_phrase': role_phrase,
        'action': action,
        'calendar_url': calendar_url,
        'year': timezone.now().year,
    }
    if action == 'accepted':
        subject = f'{responder_label} accepted your invitation to {calendar.name}'
    else:
        subject = f'{responder_label} declined your invitation to {calendar.name}'
    text_body = render_to_string('emails/calendar_invitation_response.txt', context)
    html_body = render_to_string('emails/calendar_invitation_response.html', context)
    message = _branded_message(subject, text_body, html_body, recipient.email)
    message.send(fail_silently=False)
    logger.info(
        'Calendar invitation response email sent membership_id=%s calendar_id=%s action=%s recipient_id=%s',
        membership.id,
        calendar.id,
        action,
        recipient.id,
    )
    return True


CLIENT_REVIEW_STATUS_LABELS = {
    'approved': 'Approved',
    'changes_requested': 'Changes requested',
    'rejected': 'Rejected',
}


def send_client_review_status_email(link):
    """Notify the project owner when a client responds to a final approval link."""
    user = link.user
    if user is None or not user.email:
        return False

    status = link.status
    if status not in CLIENT_REVIEW_STATUS_LABELS:
        return False

    response = link.response if isinstance(link.response, dict) else {}
    project_name = (link.project_name or 'your project').strip()
    status_label = CLIENT_REVIEW_STATUS_LABELS[status]
    client_name = str(response.get('clientName') or '').strip()
    client_company = str(response.get('clientCompany') or '').strip()
    client_line = ' · '.join(part for part in (client_name, client_company) if part)
    message = str(response.get('message') or '').strip()
    scope_changes = str(response.get('scopeChanges') or '').strip()
    review_url = f"{settings.FRONTEND_URL.rstrip('/')}/review/{link.token}"

    if status == 'approved':
        subject = f'Client approved: {project_name}'
        headline = f'{client_name or "Your client"} approved the scope.'
    elif status == 'changes_requested':
        subject = f'Changes requested: {project_name}'
        headline = f'{client_name or "Your client"} requested changes to the scope.'
    else:
        subject = f'Rejected: {project_name}'
        headline = f'{client_name or "Your client"} rejected the scope.'

    text_parts = [
        f'Hi {_display_name(user)},',
        '',
        f'{headline}',
        '',
        f'Project: {project_name}',
        f'Status: {status_label}',
    ]
    if client_line:
        text_parts.append(f'Client: {client_line}')
    if message:
        text_parts.extend(['', 'Client message:', message])
    if scope_changes:
        text_parts.extend(['', 'Requested scope changes:', scope_changes])
    text_parts.extend(['', f'View the response: {review_url}', '', 'BriefReady'])
    text_body = '\n'.join(text_parts)

    detail_rows = [
        ('Project', project_name),
        ('Status', status_label),
    ]
    if client_line:
        detail_rows.append(('Client', client_line))
    detail_html = ''.join(
        f'<p style="margin:6px 0;"><strong>{escape(label)}:</strong> {escape(value)}</p>'
        for label, value in detail_rows
    )
    notes_html = ''
    if message:
        notes_html += (
            '<p style="margin:18px 0 4px;"><strong>Client message</strong></p>'
            f'<p style="margin:0;white-space:pre-wrap;">{escape(message)}</p>'
        )
    if scope_changes:
        notes_html += (
            '<p style="margin:18px 0 4px;"><strong>Requested scope changes</strong></p>'
            f'<p style="margin:0;white-space:pre-wrap;">{escape(scope_changes)}</p>'
        )
    html_body = (
        '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#10263d;">'
        f'<p>Hi {escape(_display_name(user))},</p>'
        f'<p>{escape(headline)}</p>'
        f'{detail_html}'
        f'{notes_html}'
        f'<p style="margin-top:22px;"><a href="{escape(review_url)}" '
        'style="display:inline-block;background:#16324f;color:#ffffff;padding:10px 16px;'
        'border-radius:8px;text-decoration:none;font-weight:700;">View response</a></p>'
        f'<p style="color:#64748b;font-size:12px;word-break:break-all;">{escape(review_url)}</p>'
        '<p style="color:#64748b;font-size:12px;">BriefReady</p>'
        '</div>'
    )

    message_obj = EmailMultiAlternatives(
        subject,
        text_body,
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )
    message_obj.attach_alternative(html_body, 'text/html')
    message_obj.send(fail_silently=False)
    logger.info(
        'Client review response email sent link_id=%s user_id=%s status=%s',
        link.id,
        user.id,
        status,
    )
    return True
