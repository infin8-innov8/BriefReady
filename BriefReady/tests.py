import json
import uuid
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import patch
from urllib.error import HTTPError, URLError

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings

from BriefReady.captcha import (
    INVALID_TOKEN_MESSAGE,
    MISSING_TOKEN_MESSAGE,
    UNAVAILABLE_MESSAGE,
    CaptchaVerificationError,
    verify_captcha,
)
from BriefReady.models import AuthToken, ClientReviewLink

User = get_user_model()


class FakeResponse:
    def __init__(self, payload, status=200):
        self.status = status
        self._payload = json.dumps(payload).encode('utf-8')

    def read(self):
        return self._payload

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class CaptchaConfigTests(TestCase):
    @override_settings(
        CAP_API_ENDPOINT='http://cap.test/abc/',
        CAP_SECRET_KEY='sk-test-secret',
    )
    def test_config_exposes_public_endpoint_and_actions_without_secret(self):
        response = self.client.get('/api/captcha/config/')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload['enabled'])
        self.assertEqual(payload['apiEndpoint'], 'http://cap.test/abc/')
        self.assertEqual(
            payload['actions'],
            {
                'signup': 'signup',
                'login': 'login',
                'startReview': 'start_review',
                'requestApproval': 'request_approval',
            },
        )
        self.assertNotIn('secret', json.dumps(payload).lower())

    @override_settings(CAP_API_ENDPOINT='', CAP_SECRET_KEY='')
    def test_config_reports_disabled_when_both_settings_are_empty(self):
        response = self.client.get('/api/captcha/config/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                'enabled': False,
                'apiEndpoint': '',
                'actions': {
                    'signup': 'signup',
                    'login': 'login',
                    'startReview': 'start_review',
                    'requestApproval': 'request_approval',
                },
            },
        )


@override_settings(
    CAP_API_ENDPOINT='http://cap.test/abc/',
    CAP_SECRET_KEY='sk-test-secret',
    CAP_VERIFY_TIMEOUT_SECONDS=3,
)
class CaptchaVerificationTests(TestCase):
    @patch('BriefReady.captcha.urlopen')
    def test_valid_token_posts_expected_siteverify_payload(self, urlopen_mock):
        urlopen_mock.return_value = FakeResponse({'success': True, 'riskFlags': []})

        result = verify_captcha('  token-value  ', 'start_review')

        self.assertTrue(result['success'])
        request = urlopen_mock.call_args.args[0]
        self.assertEqual(request.full_url, 'http://cap.test/abc/siteverify')
        self.assertEqual(request.get_method(), 'POST')
        self.assertEqual(
            json.loads(request.data.decode('utf-8')),
            {
                'secret': 'sk-test-secret',
                'response': 'token-value',
                'action': 'start_review',
            },
        )
        self.assertEqual(urlopen_mock.call_args.kwargs['timeout'], 3)

    def test_missing_token_is_rejected_without_network_call(self):
        with patch('BriefReady.captcha.urlopen') as urlopen_mock:
            with self.assertRaises(CaptchaVerificationError) as raised:
                verify_captcha(None, 'signup')
        self.assertEqual(raised.exception.status, 400)
        self.assertEqual(raised.exception.code, 'missing_token')
        self.assertEqual(str(raised.exception), MISSING_TOKEN_MESSAGE)
        urlopen_mock.assert_not_called()

    def test_oversized_token_is_rejected(self):
        with patch('BriefReady.captcha.urlopen') as urlopen_mock:
            with self.assertRaises(CaptchaVerificationError) as raised:
                verify_captcha('x' * 20000, 'login')
        self.assertEqual(raised.exception.status, 400)
        self.assertEqual(raised.exception.code, 'token_too_long')
        urlopen_mock.assert_not_called()

    @patch('BriefReady.captcha.urlopen')
    def test_rejected_token_returns_invalid_message(self, urlopen_mock):
        urlopen_mock.return_value = FakeResponse({'success': False, 'error': 'invalid'})

        with self.assertRaises(CaptchaVerificationError) as raised:
            verify_captcha('bad-token', 'login')
        self.assertEqual(raised.exception.status, 400)
        self.assertEqual(str(raised.exception), INVALID_TOKEN_MESSAGE)

    @patch('BriefReady.captcha.urlopen')
    def test_upstream_server_error_is_reported_unavailable(self, urlopen_mock):
        urlopen_mock.side_effect = HTTPError(
            'http://cap.test/abc/siteverify',
            503,
            'Service Unavailable',
            {},
            BytesIO(b'{"success":false}'),
        )
        with self.assertRaises(CaptchaVerificationError) as raised:
            verify_captcha('token', 'signup')
        self.assertEqual(raised.exception.status, 503)
        self.assertEqual(str(raised.exception), UNAVAILABLE_MESSAGE)

    @patch('BriefReady.captcha.urlopen')
    def test_connection_failure_is_reported_unavailable(self, urlopen_mock):
        urlopen_mock.side_effect = URLError('connection refused')
        with self.assertRaises(CaptchaVerificationError) as raised:
            verify_captcha('token', 'signup')
        self.assertEqual(raised.exception.status, 503)
        self.assertEqual(raised.exception.code, 'unreachable')

    @override_settings(CAP_API_ENDPOINT='', CAP_SECRET_KEY='')
    def test_disabled_mode_allows_requests_without_network_call(self):
        with patch('BriefReady.captcha.urlopen') as urlopen_mock:
            self.assertEqual(verify_captcha(None, 'login'), {'success': True, 'disabled': True})
        urlopen_mock.assert_not_called()


@override_settings(
    CAP_API_ENDPOINT='http://cap.test/abc/',
    CAP_SECRET_KEY='sk-test-secret',
)
class CaptchaEnforcementTests(TestCase):
    def post_json(self, path, payload=None, auth_token=''):
        extra = {}
        if auth_token:
            extra['HTTP_AUTHORIZATION'] = f'Bearer {auth_token}'
        return self.client.post(
            path,
            data=json.dumps(payload or {}),
            content_type='application/json',
            **extra,
        )

    def test_register_requires_captcha_and_does_not_create_user(self):
        response = self.post_json(
            '/api/auth/register/',
            {
                'name': 'Test User',
                'email': 'captcha-user@example.com',
                'password': 'StrongPass123!',
                'confirm_password': 'StrongPass123!',
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()['error'], MISSING_TOKEN_MESSAGE)
        self.assertFalse(User.objects.filter(email='captcha-user@example.com').exists())

    def test_register_sends_signup_action_to_verifier(self):
        with patch('BriefReady.views.verify_captcha') as verify_mock, patch(
            'BriefReady.views.issue_otp'
        ):
            verify_mock.side_effect = CaptchaVerificationError(
                INVALID_TOKEN_MESSAGE, status=400, code='rejected'
            )
            response = self.post_json(
                '/api/auth/register/',
                {
                    'name': 'Test User',
                    'email': 'signup-action@example.com',
                    'password': 'StrongPass123!',
                    'confirm_password': 'StrongPass123!',
                    'captcha_token': 'token',
                },
            )
        self.assertEqual(response.status_code, 400)
        verify_mock.assert_called_once_with('token', 'signup')

    def test_login_sends_login_action_to_verifier(self):
        with patch('BriefReady.views.verify_captcha') as verify_mock, patch(
            'BriefReady.views.authenticate', return_value=None
        ):
            response = self.post_json(
                '/api/auth/login/',
                {'email': 'person@example.com', 'password': 'StrongPass123!', 'captcha_token': 'tok'},
            )
        self.assertEqual(response.status_code, 401)
        verify_mock.assert_called_once_with('tok', 'login')

    def test_login_returns_unavailable_when_cap_server_is_unreachable(self):
        with patch('BriefReady.captcha.urlopen', side_effect=URLError('down')):
            response = self.post_json(
                '/api/auth/login/',
                {
                    'email': 'person@example.com',
                    'password': 'StrongPass123!',
                    'captcha_token': 'some-token',
                },
            )
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()['error'], UNAVAILABLE_MESSAGE)

    def test_guest_analyze_requires_captcha(self):
        with patch('BriefReady.views.analyze_request_task.delay') as delay_mock:
            response = self.post_json('/api/analyze/', {'text': 'Build me a website'})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()['error'], MISSING_TOKEN_MESSAGE)
        delay_mock.assert_not_called()

    def test_guest_analyze_sends_start_review_action(self):
        with patch('BriefReady.views.verify_captcha') as verify_mock, patch(
            'BriefReady.views.analyze_request_task.delay',
            return_value=SimpleNamespace(id='task-guest'),
        ) as delay_mock:
            response = self.post_json(
                '/api/analyze/',
                {'text': 'Build me a website', 'captcha_token': 'guest-token'},
            )
        self.assertEqual(response.status_code, 202)
        verify_mock.assert_called_once_with('guest-token', 'start_review')
        delay_mock.assert_called_once_with('Build me a website')

    def test_signed_in_analyze_skips_captcha(self):
        user = User.objects.create_user(
            username='member@example.com',
            email='member@example.com',
            password='StrongPass123!',
            first_name='Member',
        )
        raw_token, _ = AuthToken.issue(user)
        with patch('BriefReady.views.verify_captcha') as verify_mock, patch(
            'BriefReady.views.analyze_request_task.delay',
            return_value=SimpleNamespace(id='task-member'),
        ) as delay_mock:
            response = self.post_json(
                '/api/analyze/',
                {'text': 'Build me a website'},
                auth_token=raw_token,
            )
        self.assertEqual(response.status_code, 202)
        verify_mock.assert_not_called()
        delay_mock.assert_called_once_with('Build me a website')

    def _review_payload(self, **overrides):
        return {
            'sessionId': str(uuid.uuid4()),
            'projectName': 'Website',
            'analysis': {'project_name': 'Website', 'draft_brief': {}},
            **overrides,
        }

    def test_guest_final_approval_request_requires_captcha(self):
        payload = self._review_payload()
        response = self.post_json('/api/client-reviews/', payload)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()['error'], MISSING_TOKEN_MESSAGE)
        self.assertFalse(
            ClientReviewLink.objects.filter(session_id=payload['sessionId']).exists()
        )

    @patch('BriefReady.views.verify_captcha')
    def test_guest_final_approval_request_uses_request_approval_action(self, verify_mock):
        verify_mock.return_value = {'success': True}
        payload = self._review_payload(captcha_token='approval-token')
        response = self.post_json('/api/client-reviews/', payload)
        self.assertEqual(response.status_code, 201)
        verify_mock.assert_called_once_with('approval-token', 'request_approval')
        link = ClientReviewLink.objects.get(session_id=payload['sessionId'])
        self.assertIsNone(link.user)
        self.assertFalse(link.notify_on_response)

    @patch('BriefReady.views.verify_captcha')
    def test_guest_pending_approval_update_does_not_require_new_captcha(self, verify_mock):
        verify_mock.return_value = {'success': True}
        payload = self._review_payload(captcha_token='approval-token')
        first = self.post_json('/api/client-reviews/', payload)
        self.assertEqual(first.status_code, 201)
        verify_mock.reset_mock()

        updated_payload = self._review_payload(
            sessionId=payload['sessionId'],
            projectName='Website v2',
        )
        second = self.post_json('/api/client-reviews/', updated_payload)
        self.assertEqual(second.status_code, 200)
        verify_mock.assert_not_called()
        link = ClientReviewLink.objects.get(session_id=payload['sessionId'])
        self.assertEqual(link.project_name, 'Website v2')

    def test_guest_approval_revision_requires_captcha(self):
        payload = self._review_payload()
        link = ClientReviewLink.objects.create(
            session_id=payload['sessionId'],
            project_name='Website',
            analysis=payload['analysis'],
            status=ClientReviewLink.STATUS_APPROVED,
            response={'decision': 'approved', 'clientName': 'Client'},
        )
        old_token = link.token

        missing = self.post_json(
            '/api/client-reviews/',
            {**payload, 'revise': True},
        )
        self.assertEqual(missing.status_code, 400)
        self.assertEqual(missing.json()['error'], MISSING_TOKEN_MESSAGE)

        with patch('BriefReady.views.verify_captcha') as verify_mock:
            verify_mock.return_value = {'success': True}
            revised = self.post_json(
                '/api/client-reviews/',
                {**payload, 'revise': True, 'captcha_token': 'revise-token'},
            )
            verify_mock.assert_called_once_with('revise-token', 'request_approval')
        self.assertEqual(revised.status_code, 200)
        link.refresh_from_db()
        self.assertEqual(link.status, ClientReviewLink.STATUS_PENDING)
        self.assertNotEqual(link.token, old_token)
        self.assertEqual(len(link.history), 1)

    @patch('BriefReady.views.verify_captcha')
    def test_signed_in_final_approval_request_skips_captcha(self, verify_mock):
        user = User.objects.create_user(
            username='owner@example.com',
            email='owner@example.com',
            password='StrongPass123!',
            first_name='Owner',
        )
        raw_token, _ = AuthToken.issue(user)
        payload = self._review_payload()
        response = self.post_json('/api/client-reviews/', payload, auth_token=raw_token)
        self.assertEqual(response.status_code, 201)
        verify_mock.assert_not_called()
        link = ClientReviewLink.objects.get(session_id=payload['sessionId'])
        self.assertEqual(link.user, user)

    @patch('BriefReady.views.notify_client_review_status_task.delay')
    def test_client_review_submit_updates_status_and_queues_email(self, delay_mock):
        user = User.objects.create_user(
            username='approval-owner@example.com',
            email='approval-owner@example.com',
            password='StrongPass123!',
            first_name='Owner',
        )
        link = ClientReviewLink.objects.create(
            session_id=uuid.uuid4(),
            user=user,
            project_name='Website',
            analysis={'project_name': 'Website', 'draft_brief': {}},
            notify_on_response=True,
        )
        response = self.post_json(
            f'/api/client-reviews/{link.token}/submit/',
            {
                'decision': 'approved',
                'scopeConfirmed': True,
                'clientName': 'Client',
            },
        )
        self.assertEqual(response.status_code, 200)
        link.refresh_from_db()
        self.assertEqual(link.status, ClientReviewLink.STATUS_APPROVED)
        self.assertEqual(link.response['decision'], 'approved')
        delay_mock.assert_called_once_with(link.id)
