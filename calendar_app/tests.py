import json

from django.contrib.auth import get_user_model
from django.test import TestCase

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
        self.assertEqual(
            self.client.delete(f'/api/calendar/calendars/{calendar_id}/').status_code,
            204,
        )
        self.assertEqual(self.client.get('/api/calendar/calendars/').json()['calendars'], [])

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
