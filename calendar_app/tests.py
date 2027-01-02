import json
from types import SimpleNamespace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings

from BriefReady.emails import send_welcome_email
from BriefReady.models import AuthToken

User = get_user_model()


class CalendarAPITestCase(TestCase):
    def setUp(self):
        self.owner = self.make_user('owner@example.com', 'Olivia Owner')
        self.editor = self.make_user('editor@example.com', 'Eddie Editor')
        self.viewer = self.make_user('viewer@example.com', 'Vera Viewer')
        self.outsider = self.make_user('outsider@example.com', 'Oscar Outsider')

    def make_user(self, email, name):
        first, _, last = name.partition(' ')
        return User.objects.create_user(
            username=email,
            email=email,
            password='StrongPass123!',
            first_name=first,
            last_name=last,
        )

    def auth(self, user):
        raw_token, _ = AuthToken.issue(user)
        self.client.defaults['HTTP_AUTHORIZATION'] = f'Bearer {raw_token}'

    def post_json(self, path, payload=None):
        return self.client.post(
            path,
            data=json.dumps(payload or {}),
            content_type='application/json',
        )

    def patch_json(self, path, payload):
        return self.client.patch(
            path,
            data=json.dumps(payload),
            content_type='application/json',
        )

    def create_calendar(self, name='Studio Schedule'):
        self.auth(self.owner)
        response = self.post_json('/api/calendar/calendars/', {'name': name, 'color': 'teal'})
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()['calendar']

    def invite(self, calendar_id, email, role):
        self.auth(self.owner)
        response = self.post_json(
            f'/api/calendar/calendars/{calendar_id}/members/',
            {'email': email, 'role': role},
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()['member']

    def create_event(self, calendar_id, title='Client kickoff', data=None):
        self.auth(self.owner)
        payload = {
            'calendar': calendar_id,
            'title': title,
            'start': '2026-02-10T10:00:00Z',
            'end': '2026-02-10T11:00:00Z',
        }
        if data:
            payload.update(data)
        response = self.post_json('/api/calendar/events/', payload)
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()['event']

    def test_calendar_endpoints_require_briefready_auth(self):
        self.assertEqual(self.client.get('/api/calendar/calendars/').status_code, 401)
        self.assertEqual(self.client.get('/api/calendar/events/').status_code, 401)
        self.client.defaults['HTTP_AUTHORIZATION'] = 'Bearer invalid'
        self.assertEqual(self.client.get('/api/calendar/calendars/').status_code, 401)

    def test_calendar_creation_grants_owner_membership_and_isolates_outsiders(self):
        calendar = self.create_calendar()
        self.assertEqual(calendar['role'], 'owner')
        self.assertEqual(calendar['memberCount'], 1)
        self.assertEqual(calendar['ownerEmail'], 'owner@example.com')

        self.auth(self.outsider)
        self.assertEqual(self.client.get('/api/calendar/calendars/').json()['calendars'], [])
        self.assertEqual(self.client.get(f"/api/calendar/calendars/{calendar['id']}/").status_code, 404)
        self.assertEqual(self.client.get('/api/calendar/events/').json()['events'], [])
        create = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar['id'],
                'title': 'Hijack',
                'start': '2026-02-10T10:00:00Z',
                'end': '2026-02-10T11:00:00Z',
            },
        )
        self.assertEqual(create.status_code, 404)

    def test_role_permissions_and_member_management(self):
        calendar = self.create_calendar()
        calendar_id = calendar['id']
        editor_invite = self.invite(calendar_id, 'EDITOR@example.com', 'editor')
        viewer_invite = self.invite(calendar_id, 'viewer@example.com', 'viewer')
        self.assertIn('/calendar/invite/', editor_invite['inviteUrl'])
        self.assertIn('/calendar/invite/', viewer_invite['inviteUrl'])

        editor_token = editor_invite['inviteUrl'].rsplit('/', 1)[-1]
        viewer_token = viewer_invite['inviteUrl'].rsplit('/', 1)[-1]

        self.auth(self.editor)
        self.assertEqual(self.client.get('/api/calendar/calendars/').json()['calendars'], [])
        pending = self.client.get('/api/calendar/invitations/').json()['invitations']
        self.assertEqual(len(pending), 1)
        self.assertEqual(pending[0]['calendarName'], 'Studio Schedule')
        self.assertEqual(pending[0]['inviteToken'], editor_token)
        self.assertEqual(
            self.client.get(f'/api/calendar/invitations/{editor_token}/').status_code,
            200,
        )

        self.auth(self.outsider)
        mismatch = self.client.post(f'/api/calendar/invitations/{editor_token}/accept/')
        self.assertEqual(mismatch.status_code, 403)

        self.auth(self.editor)
        accept_editor = self.client.post(f'/api/calendar/invitations/{editor_token}/accept/')
        self.assertEqual(accept_editor.status_code, 200, accept_editor.content)
        self.auth(self.viewer)
        accept_viewer = self.client.post(f'/api/calendar/invitations/{viewer_token}/accept/')
        self.assertEqual(accept_viewer.status_code, 200, accept_viewer.content)

        self.auth(self.viewer)
        self.assertEqual(len(self.client.get('/api/calendar/calendars/').json()['calendars']), 1)
        self.assertEqual(self.client.get('/api/calendar/events/').status_code, 200)
        self.assertEqual(
            self.client.get(f'/api/calendar/calendars/{calendar_id}/members/').status_code,
            200,
        )
        denied_event = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar_id,
                'title': 'Viewer event',
                'start': '2026-02-10T10:00:00Z',
                'end': '2026-02-10T11:00:00Z',
            },
        )
        self.assertEqual(denied_event.status_code, 403)
        denied_invite = self.post_json(
            f'/api/calendar/calendars/{calendar_id}/members/',
            {'email': 'someone@example.com', 'role': 'viewer'},
        )
        self.assertEqual(denied_invite.status_code, 403)
        denied_patch = self.patch_json(
            f'/api/calendar/calendars/{calendar_id}/',
            {'name': 'Renamed'},
        )
        self.assertEqual(denied_patch.status_code, 403)

        self.auth(self.editor)
        create = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar_id,
                'title': 'Editor event',
                'start': '2026-02-10T10:00:00Z',
                'end': '2026-02-10T11:00:00Z',
            },
        )
        self.assertEqual(create.status_code, 201, create.content)
        event = create.json()['event']
        event_id = event['id']
        self.assertEqual(event['calendarRole'], 'editor')
        patch_event = self.patch_json(
            f'/api/calendar/events/{event_id}/',
            {'title': 'Updated by editor'},
        )
        self.assertEqual(patch_event.status_code, 200)
        self.assertEqual(patch_event.json()['event']['title'], 'Updated by editor')
        self.assertEqual(
            self.patch_json(
                f'/api/calendar/calendars/{calendar_id}/',
                {'name': 'Nope'},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f'/api/calendar/calendars/{calendar_id}/').status_code,
            403,
        )
        self.assertEqual(self.client.delete(f'/api/calendar/events/{event_id}/').status_code, 204)

        self.auth(self.owner)
        members = self.client.get(f'/api/calendar/calendars/{calendar_id}/members/').json()['members']
        by_email = {member['email']: member for member in members}
        editor_member_id = by_email['editor@example.com']['id']
        viewer_member_id = by_email['viewer@example.com']['id']
        owner_member_id = by_email['owner@example.com']['id']

        role_change = self.patch_json(
            f'/api/calendar/calendars/{calendar_id}/members/{viewer_member_id}/',
            {'role': 'editor'},
        )
        self.assertEqual(role_change.status_code, 200)
        self.assertEqual(role_change.json()['member']['role'], 'editor')
        self.assertEqual(
            self.client.delete(
                f'/api/calendar/calendars/{calendar_id}/members/{owner_member_id}/'
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.delete(
                f'/api/calendar/calendars/{calendar_id}/members/{editor_member_id}/'
            ).status_code,
            204,
        )

        self.auth(self.editor)
        self.assertEqual(self.client.get('/api/calendar/calendars/').json()['calendars'], [])
        self.assertEqual(self.client.get(f'/api/calendar/calendars/{calendar_id}/').status_code, 404)

        self.auth(self.owner)
        rename = self.patch_json(
            f'/api/calendar/calendars/{calendar_id}/',
            {'name': 'Renamed Studio'},
        )
        self.assertEqual(rename.status_code, 200)
        self.assertEqual(rename.json()['calendar']['name'], 'Renamed Studio')
        trash = self.post_json(f'/api/calendar/calendars/{calendar_id}/trash/')
        self.assertEqual(trash.status_code, 200, trash.content)
        self.assertIsNotNone(trash.json()['calendar']['trashedAt'])
        self.assertEqual(self.client.get('/api/calendar/calendars/').json()['calendars'], [])
        self.assertEqual(
            self.client.delete(f'/api/calendar/calendars/{calendar_id}/').status_code,
            204,
        )
        self.assertEqual(self.client.get('/api/calendar/calendars/').json()['calendars'], [])

    def test_calendar_trash_restore_and_permanent_delete_flow(self):
        calendar = self.create_calendar('Trash Flow')
        calendar_id = calendar['id']
        event = self.create_event(calendar_id, title='Survives trash')
        invite = self.invite(calendar_id, 'editor@example.com', 'editor')
        token = invite['inviteUrl'].rsplit('/', 1)[-1]

        # Direct permanent delete is blocked until the calendar is trashed.
        self.auth(self.owner)
        blocked = self.client.delete(f'/api/calendar/calendars/{calendar_id}/')
        self.assertEqual(blocked.status_code, 409)
        self.assertEqual(
            blocked.json()['error'],
            'Move this calendar to trash before deleting it permanently.',
        )
        self.assertEqual(
            len(self.client.get('/api/calendar/calendars/').json()['calendars']),
            1,
        )

        # Moving to trash hides it from active lists, events, and invitations.
        trashed = self.post_json(f'/api/calendar/calendars/{calendar_id}/trash/')
        self.assertEqual(trashed.status_code, 200, trashed.content)
        self.assertIsNotNone(trashed.json()['calendar']['trashedAt'])
        listing = self.client.get('/api/calendar/calendars/').json()
        self.assertEqual(listing['calendars'], [])
        self.assertEqual([item['id'] for item in listing['trashedCalendars']], [calendar_id])
        self.assertEqual(self.client.get('/api/calendar/events/').json()['events'], [])
        self.assertEqual(
            self.client.get(f"/api/calendar/events/{event['id']}/").status_code,
            404,
        )
        self.assertEqual(
            self.client.get(f'/api/calendar/calendars/{calendar_id}/').status_code,
            404,
        )
        self.assertEqual(
            self.client.get(f'/api/calendar/calendars/{calendar_id}/members/').status_code,
            404,
        )

        self.auth(self.editor)
        self.assertEqual(self.client.get('/api/calendar/invitations/').json()['invitations'], [])
        self.assertEqual(
            self.client.get(f'/api/calendar/invitations/{token}/').status_code,
            404,
        )
        self.assertEqual(
            self.post_json(f'/api/calendar/calendars/{calendar_id}/trash/').status_code,
            404,
        )

        # Restoring brings the calendar, events, and pending invite back.
        self.auth(self.owner)
        restored = self.post_json(f'/api/calendar/calendars/{calendar_id}/restore/')
        self.assertEqual(restored.status_code, 200, restored.content)
        self.assertIsNone(restored.json()['calendar']['trashedAt'])
        listing = self.client.get('/api/calendar/calendars/').json()
        self.assertEqual([item['id'] for item in listing['calendars']], [calendar_id])
        self.assertEqual(listing['trashedCalendars'], [])
        self.assertEqual(
            len(self.client.get('/api/calendar/events/').json()['events']),
            1,
        )
        self.auth(self.editor)
        self.assertEqual(
            len(self.client.get('/api/calendar/invitations/').json()['invitations']),
            1,
        )
        accepted = self.client.post(f'/api/calendar/invitations/{token}/accept/')
        self.assertEqual(accepted.status_code, 200, accepted.content)
        self.assertEqual(
            self.post_json(f'/api/calendar/calendars/{calendar_id}/trash/').status_code,
            403,
        )
        self.assertEqual(
            self.post_json(f'/api/calendar/calendars/{calendar_id}/restore/').status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f'/api/calendar/calendars/{calendar_id}/').status_code,
            403,
        )

        # Trash again, then permanent delete removes everything.
        self.auth(self.owner)
        self.assertEqual(
            self.post_json(f'/api/calendar/calendars/{calendar_id}/trash/').status_code,
            200,
        )
        self.assertEqual(
            self.client.delete(f'/api/calendar/calendars/{calendar_id}/').status_code,
            204,
        )
        listing = self.client.get('/api/calendar/calendars/').json()
        self.assertEqual(listing['calendars'], [])
        self.assertEqual(listing['trashedCalendars'], [])
        self.assertEqual(self.client.get('/api/calendar/events/').json()['events'], [])

        # Non-owners cannot trash, restore, or permanently delete.
        other = self.create_calendar('Protected')
        other_id = other['id']
        self.auth(self.outsider)
        self.assertEqual(
            self.post_json(f'/api/calendar/calendars/{other_id}/trash/').status_code,
            404,
        )
        self.assertEqual(
            self.post_json(f'/api/calendar/calendars/{other_id}/restore/').status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f'/api/calendar/calendars/{other_id}/').status_code,
            404,
        )

    def test_invitation_validation_decline_and_single_use(self):
        calendar = self.create_calendar()
        calendar_id = calendar['id']
        invite = self.invite(calendar_id, 'viewer@example.com', 'viewer')
        token = invite['inviteUrl'].rsplit('/', 1)[-1]

        duplicate = self.post_json(
            f'/api/calendar/calendars/{calendar_id}/members/',
            {'email': 'viewer@example.com', 'role': 'viewer'},
        )
        self.assertEqual(duplicate.status_code, 400)

        owner_invite = self.post_json(
            f'/api/calendar/calendars/{calendar_id}/members/',
            {'email': 'owner@example.com', 'role': 'editor'},
        )
        self.assertEqual(owner_invite.status_code, 400)

        self.auth(self.viewer)
        decline = self.client.post(f'/api/calendar/invitations/{token}/decline/')
        self.assertEqual(decline.status_code, 200)
        self.assertEqual(
            self.client.get(f'/api/calendar/invitations/{token}/').status_code,
            404,
        )
        self.assertEqual(
            self.client.post(f'/api/calendar/invitations/{token}/accept/').status_code,
            404,
        )

        reinvite = self.invite(calendar_id, 'viewer@example.com', 'editor')
        new_token = reinvite['inviteUrl'].rsplit('/', 1)[-1]
        self.auth(self.viewer)
        accepted = self.client.post(f'/api/calendar/invitations/{new_token}/accept/')
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(
            self.client.post(f'/api/calendar/invitations/{new_token}/accept/').status_code,
            404,
        )

    def test_event_validation_filters_and_cross_calendar_move(self):
        calendar = self.create_calendar('Primary')
        second = self.create_calendar('Second')
        event = self.create_event(
            calendar['id'],
            data={
                'start': '2026-02-10T10:00:00Z',
                'end': '2026-02-10T11:00:00Z',
                'location': 'Video call',
            },
        )
        invalid = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar['id'],
                'title': 'Bad range',
                'start': '2026-02-10T11:00:00Z',
                'end': '2026-02-10T10:00:00Z',
            },
        )
        self.assertEqual(invalid.status_code, 400)

        self.auth(self.owner)
        window = self.client.get(
            '/api/calendar/events/?start=2026-02-10T00:00:00Z&end=2026-02-11T00:00:00Z'
        ).json()
        self.assertEqual(len(window['events']), 1)
        outside = self.client.get(
            '/api/calendar/events/?start=2026-02-12T00:00:00Z&end=2026-02-13T00:00:00Z'
        ).json()
        self.assertEqual(outside['events'], [])
        filtered = self.client.get(f"/api/calendar/events/?calendar={calendar['id']}").json()
        self.assertEqual(len(filtered['events']), 1)
        self.assertEqual(filtered['events'][0]['location'], 'Video call')
        self.assertEqual(
            self.client.get(f"/api/calendar/events/?calendar={second['id']}").json()['events'],
            [],
        )

        invite = self.invite(calendar['id'], 'editor@example.com', 'editor')
        token = invite['inviteUrl'].rsplit('/', 1)[-1]
        self.auth(self.editor)
        self.client.post(f'/api/calendar/invitations/{token}/accept/')
        move = self.patch_json(
            f"/api/calendar/events/{event['id']}/",
            {'calendar': second['id']},
        )
        self.assertEqual(move.status_code, 404)
        self.assertEqual(
            self.client.get(f"/api/calendar/events/{event['id']}/").status_code,
            200,
        )

        self.auth(self.outsider)
        self.assertEqual(
            self.client.get(f"/api/calendar/events/{event['id']}/").status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/calendar/events/{event['id']}/").status_code,
            404,
        )

    def test_calendar_list_role_counts_and_same_email_reuse(self):
        calendar = self.create_calendar()
        self.invite(calendar['id'], 'viewer@example.com', 'viewer')
        self.auth(self.owner)
        owner_view = self.client.get('/api/calendar/calendars/').json()['calendars'][0]
        self.assertEqual(owner_view['memberCount'], 2)
        self.assertEqual(owner_view['role'], 'owner')

        invite = self.invite(calendar['id'], 'outsider@example.com', 'viewer')
        token = invite['inviteUrl'].rsplit('/', 1)[-1]
        self.auth(self.outsider)
        self.client.post(f'/api/calendar/invitations/{token}/accept/')
        calendars = self.client.get('/api/calendar/calendars/').json()['calendars']
        self.assertEqual(len(calendars), 1)
        self.assertEqual(calendars[0]['role'], 'viewer')
        self.assertEqual(calendars[0]['memberCount'], 3)

    def test_all_day_events_and_planning_fields(self):
        calendar = self.create_calendar()
        self.auth(self.owner)
        response = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar['id'],
                'title': 'Team offsite',
                'start': '2026-03-10',
                'end': '2026-03-11',
                'allDay': True,
                'eventType': 'deadline',
                'priority': 'high',
                'location': 'Studio B / Zoom',
            },
        )
        self.assertEqual(response.status_code, 201, response.content)
        event = response.json()['event']
        self.assertTrue(event['allDay'])
        self.assertEqual(event['startDate'], '2026-03-10')
        self.assertEqual(event['endDate'], '2026-03-11')
        self.assertEqual(event['start'], '2026-03-10T00:00:00+00:00')
        self.assertEqual(event['end'], '2026-03-12T00:00:00+00:00')
        self.assertEqual(event['eventType'], 'deadline')
        self.assertEqual(event['priority'], 'high')
        self.assertEqual(event['location'], 'Studio B / Zoom')

        single_day = self.create_event(
            calendar['id'],
            title='Holiday',
            data={
                'start': '2026-03-20',
                'end': '2026-03-20',
                'allDay': True,
            },
        )
        self.assertEqual(single_day['startDate'], '2026-03-20')
        self.assertEqual(single_day['endDate'], '2026-03-20')
        self.assertEqual(single_day['eventType'], 'meeting')
        self.assertEqual(single_day['priority'], 'medium')

        invalid_range = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar['id'],
                'title': 'Bad all-day range',
                'start': '2026-03-12',
                'end': '2026-03-10',
                'allDay': True,
            },
        )
        self.assertEqual(invalid_range.status_code, 400)
        invalid_type = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar['id'],
                'title': 'Bad type',
                'start': '2026-03-10T10:00:00Z',
                'end': '2026-03-10T11:00:00Z',
                'eventType': 'unknown',
            },
        )
        self.assertEqual(invalid_type.status_code, 400)
        invalid_priority = self.post_json(
            '/api/calendar/events/',
            {
                'calendar': calendar['id'],
                'title': 'Bad priority',
                'start': '2026-03-10T10:00:00Z',
                'end': '2026-03-10T11:00:00Z',
                'priority': 'urgent',
            },
        )
        self.assertEqual(invalid_priority.status_code, 400)

        patched = self.patch_json(
            f"/api/calendar/events/{single_day['id']}/",
            {'allDay': False, 'start': '2026-03-20T09:00:00Z', 'end': '2026-03-20T10:00:00Z'},
        )
        self.assertEqual(patched.status_code, 200, patched.content)
        self.assertFalse(patched.json()['event']['allDay'])
        self.assertIsNone(patched.json()['event']['startDate'])
        self.assertIsNone(patched.json()['event']['endDate'])

        window = self.client.get(
            '/api/calendar/events/?start=2026-03-10T00:00:00Z&end=2026-03-11T00:00:00Z'
        ).json()['events']
        self.assertEqual([item['title'] for item in window], ['Team offsite'])


    def test_invitation_email_uses_branded_inline_logo_only(self):
        calendar = self.create_calendar('Client Planning')
        response = self.post_json(
            f"/api/calendar/calendars/{calendar['id']}/members/",
            {'email': 'editor@example.com', 'role': 'editor'},
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(response.json()['emailSent'])
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ['editor@example.com'])
        self.assertEqual(
            message.subject,
            'Olivia Owner (owner@example.com) added you as an editor to Client Planning on BriefReady',
        )
        invite_url = response.json()['member']['inviteUrl']
        self.assertIn(invite_url, message.body)
        self.assertIn('Access: Editor', message.body)
        self.assertIn('Olivia Owner (owner@example.com) added you as an editor', message.body)
        self.assertIn('Sign in with your existing BriefReady account', message.body)
        html = message.alternatives[0][0]
        self.assertIn('cid:briefready-logo', html)
        self.assertIn(invite_url, html)
        self.assertIn('Client Planning', html)
        self.assertIn('Olivia Owner (owner@example.com) added you as', html)
        raw = message.message().as_string()
        self.assertIn('Content-ID: <briefready-logo>', raw)
        self.assertIn('Content-Disposition: inline', raw)
        self.assertNotIn('Content-Disposition: attachment', raw)
        self.assertNotIn('filename=', raw)

    def test_invitation_detail_reports_inviter_label_and_account_presence(self):
        calendar = self.create_calendar('Client Planning')
        existing = self.invite(calendar['id'], 'editor@example.com', 'editor')
        existing_token = existing['inviteUrl'].rsplit('/', 1)[-1]
        detail = self.client.get(f'/api/calendar/invitations/{existing_token}/')
        self.assertEqual(detail.status_code, 200)
        invitation = detail.json()['invitation']
        self.assertEqual(invitation['invitedByName'], 'Olivia Owner')
        self.assertEqual(invitation['invitedByEmail'], 'owner@example.com')
        self.assertEqual(
            invitation['invitedByLabel'],
            'Olivia Owner (owner@example.com)',
        )
        self.assertTrue(invitation['accountExists'])

        new_person = self.invite(calendar['id'], 'newguest@example.com', 'viewer')
        new_token = new_person['inviteUrl'].rsplit('/', 1)[-1]
        new_detail = self.client.get(f'/api/calendar/invitations/{new_token}/').json()['invitation']
        self.assertFalse(new_detail['accountExists'])

    def test_new_invitee_email_uses_create_account_copy(self):
        calendar = self.create_calendar('New Team')
        self.auth(self.owner)
        response = self.post_json(
            f"/api/calendar/calendars/{calendar['id']}/members/",
            {'email': 'newguest@example.com', 'role': 'viewer'},
        )
        self.assertEqual(response.status_code, 201, response.content)
        message = mail.outbox[-1]
        self.assertEqual(message.to, ['newguest@example.com'])
        self.assertEqual(
            message.subject,
            'Olivia Owner (owner@example.com) added you as a viewer to New Team on BriefReady',
        )
        self.assertIn('Create your BriefReady account', message.body)
        self.assertIn(response.json()['member']['inviteUrl'], message.body)

    def test_invitation_acceptance_emails_host_user(self):
        calendar = self.create_calendar('Client Planning')
        invite = self.invite(calendar['id'], 'editor@example.com', 'editor')
        token = invite['inviteUrl'].rsplit('/', 1)[-1]
        mail.outbox.clear()
        self.auth(self.editor)
        accepted = self.client.post(f'/api/calendar/invitations/{token}/accept/')
        self.assertEqual(accepted.status_code, 200, accepted.content)
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ['owner@example.com'])
        self.assertEqual(
            message.subject,
            'Eddie Editor (editor@example.com) accepted your invitation to Client Planning',
        )
        self.assertIn('accepted your invitation', message.body)
        self.assertIn('an editor', message.body)
        self.assertIn('/calendar', message.body)
        self.assertIn('cid:briefready-logo', message.alternatives[0][0])
        raw = message.message().as_string()
        self.assertIn('Content-Disposition: inline', raw)
        self.assertNotIn('filename=', raw)

    def test_invitation_decline_emails_host_user_and_failure_does_not_block(self):
        calendar = self.create_calendar('Client Planning')
        invite = self.invite(calendar['id'], 'viewer@example.com', 'viewer')
        token = invite['inviteUrl'].rsplit('/', 1)[-1]
        mail.outbox.clear()
        self.auth(self.viewer)
        decline = self.client.post(f'/api/calendar/invitations/{token}/decline/')
        self.assertEqual(decline.status_code, 200, decline.content)
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ['owner@example.com'])
        self.assertEqual(
            message.subject,
            'Vera Viewer (viewer@example.com) declined your invitation to Client Planning',
        )
        self.assertIn('declined your invitation', message.body)

        reinvite = self.invite(calendar['id'], 'viewer@example.com', 'viewer')
        new_token = reinvite['inviteUrl'].rsplit('/', 1)[-1]
        mail.outbox.clear()
        self.auth(self.viewer)
        with patch(
            'calendar_app.views.send_calendar_invitation_response_email',
            side_effect=RuntimeError('smtp down'),
        ):
            accepted = self.client.post(f'/api/calendar/invitations/{new_token}/accept/')
        self.assertEqual(accepted.status_code, 200, accepted.content)

    def test_welcome_email_uses_inline_logo_without_file_attachment(self):
        send_welcome_email(self.owner)
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ['owner@example.com'])
        self.assertEqual(message.subject, 'Welcome to BriefReady — your account is ready')
        self.assertIn('cid:briefready-logo', message.alternatives[0][0])
        raw = message.message().as_string()
        self.assertIn('Content-ID: <briefready-logo>', raw)
        self.assertIn('Content-Disposition: inline', raw)
        self.assertNotIn('Content-Disposition: attachment', raw)
        self.assertNotIn('filename=', raw)
        self.assertNotIn('briefready-logo.png', raw)

    def test_invitation_survives_email_delivery_failure(self):
        calendar = self.create_calendar('Mail Failure')
        with patch(
            'calendar_app.views.send_calendar_invitation_email',
            side_effect=RuntimeError('smtp down'),
        ):
            response = self.post_json(
                f"/api/calendar/calendars/{calendar['id']}/members/",
                {'email': 'viewer@example.com', 'role': 'viewer'},
            )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertFalse(response.json()['emailSent'])
        self.assertEqual(response.json()['member']['status'], 'pending')
        self.auth(self.owner)
        members = self.client.get(
            f"/api/calendar/calendars/{calendar['id']}/members/"
        ).json()['members']
        self.assertEqual(len(members), 2)

    @override_settings(
        LLM_API_KEY='test-key',
        LLM_API_BASE_URL='https://llm.example.test/v1',
        LLM_MODEL='test-model',
        LLM_ENABLE_THINKING=False,
    )
    def test_enhance_notes_endpoint(self):
        self.assertEqual(
            self.post_json('/api/calendar/events/enhance-notes/', {'notes': 'Call client.'}).status_code,
            401,
        )
        self.auth(self.owner)
        self.assertEqual(
            self.post_json('/api/calendar/events/enhance-notes/', {'notes': '   '}).status_code,
            400,
        )
        fake_response = SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(
                        content='Here:\n1. Call the client.\n- Send the brief.'
                    )
                )
            ]
        )
        with patch('calendar_app.notes.OpenAI') as mock_openai:
            mock_client = mock_openai.return_value
            mock_client.chat.completions.create.return_value = fake_response
            response = self.post_json(
                '/api/calendar/events/enhance-notes/',
                {'notes': 'Please call the client and send the brief.'},
            )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(
            response.json()['notes'],
            '- Here:\n- Call the client.\n- Send the brief.',
        )
        create_kwargs = mock_client.chat.completions.create.call_args.kwargs
        self.assertIn('ASD-STE100', create_kwargs['messages'][0]['content'])
        self.assertIn(
            'Please call the client and send the brief.',
            create_kwargs['messages'][1]['content'],
        )

        with patch('calendar_app.notes.OpenAI') as mock_openai:
            mock_openai.return_value.chat.completions.create.side_effect = RuntimeError('boom')
            failed = self.post_json(
                '/api/calendar/events/enhance-notes/',
                {'notes': 'Call the client.'},
            )
        self.assertEqual(failed.status_code, 503)
        self.assertEqual(
            failed.json()['error'],
            'Could not enhance the notes. Please try again.',
        )

    def test_enhance_notes_requires_configuration(self):
        self.auth(self.owner)
        with override_settings(LLM_API_KEY=''):
            response = self.post_json(
                '/api/calendar/events/enhance-notes/',
                {'notes': 'Call the client.'},
            )
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()['error'], 'Notes enhancement is not configured.')
