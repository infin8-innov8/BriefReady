"""HTTP endpoints for BriefReady accounts, saved content, temp sessions, and analysis."""

import json
import logging
import uuid

from celery.result import AsyncResult
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import HttpResponseRedirect, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods, require_POST
from kombu.exceptions import OperationalError as KombuOperationalError

from .captcha import (
    CaptchaVerificationError,
    captcha_api_endpoint,
    captcha_configured,
    verify_captcha,
)
from .celery import app as celery_app
from .emails import send_client_review_status_email, send_welcome_email
from .models import (
    AuthToken,
    ClientReviewLink,
    EmailOTP,
    SavedAnalysis,
    SavedRequest,
    generate_client_review_token,
    hash_token,
)
from .otp import (
    OTPDeliveryError,
    OTPRateLimited,
    OTPVerificationError,
    issue_otp,
    verify_otp,
)
from .review_sessions import (
    MAX_CHAT_NAME_CHARS as MAX_CHAT_NAME_LIMIT,
    ReviewSessionError,
    default_chat_name,
    delete_session_state,
    load_session_state,
    sanitize_chat_name,
    sanitize_messages,
    sanitize_session_state,
    save_session_state,
)
from .tasks import analyze_request_task, notify_client_review_status_task

logger = logging.getLogger(__name__)
User = get_user_model()
INVALID_EMAIL_ERROR = 'Email is not valid. Enter an email address like name@example.com.'


def _json_response(payload, status=200):
    """Return JSON with no-store caching because requests may contain client data."""
    response = JsonResponse(payload, status=status)
    response['Cache-Control'] = 'no-store'
    return response


def _error(message, status):
    return _json_response({'error': message}, status=status)


def _parse_json_body(request):
    try:
        payload = json.loads(request.body.decode('utf-8') or '{}')
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, _error('Invalid JSON request body.', 400)
    if not isinstance(payload, dict):
        return None, _error('Request body must be a JSON object.', 400)
    return payload, None


def _validated_request_text(payload):
    text = payload.get('text')
    if not isinstance(text, str) or not text.strip():
        return None, _error('Paste the client request before continuing.', 400)
    text = text.strip()
    if len(text) > settings.LLM_MAX_INPUT_CHARS:
        return None, _error(
            f'Client request must be {settings.LLM_MAX_INPUT_CHARS:,} characters or fewer.',
            400,
        )
    return text, None


def _serialize_user(user):
    name = user.first_name.strip() if user.first_name else ''
    return {'id': user.id, 'name': name or user.email, 'email': user.email}


def _serialize_saved_request(item):
    return {'id': item.id, 'text': item.text, 'savedAt': item.created_at.isoformat()}


def _serialize_chat(item):
    messages = item.messages if isinstance(item.messages, list) else []
    analysis = item.analysis if isinstance(item.analysis, dict) and item.analysis else None
    return {
        'id': item.id,
        'sessionId': str(item.session_id),
        'name': item.name or default_chat_name(messages),
        'text': item.text,
        'messages': messages,
        'analysis': analysis,
        'analysisText': item.analysis_text or '',
        'messageCount': len(messages),
        'hasAnalysis': bool(analysis),
        'deletedAt': item.deleted_at.isoformat() if item.deleted_at else None,
        'savedAt': item.created_at.isoformat(),
        'createdAt': item.created_at.isoformat(),
        'updatedAt': item.updated_at.isoformat(),
    }


def _raw_bearer_token(request):
    header = request.headers.get('Authorization', '')
    scheme, _, token = header.partition(' ')
    if scheme.lower() != 'bearer' or not token.strip():
        return ''
    return token.strip()


def _resolve_auth(request):
    token = AuthToken.resolve(_raw_bearer_token(request))
    if token is None:
        return None, None
    return token, token.user


def _auth_required(request):
    _, user = _resolve_auth(request)
    if user is None:
        return None, _error('Sign in to continue.', 401)
    return user, None


def _verify_captcha(payload, action):
    try:
        verify_captcha(payload.get('captcha_token'), action)
    except CaptchaVerificationError as exc:
        logger.info(
            'CAPTCHA verification rejected action=%s status=%s reason=%s',
            action,
            exc.status,
            exc.code,
        )
        return _error(str(exc), exc.status)
    return None


@require_GET
def captcha_config(request):
    """Expose only the public Cap widget endpoint; the secret stays server-side."""
    configured = captcha_configured()
    return _json_response(
        {
            'enabled': configured,
            'apiEndpoint': captcha_api_endpoint(),
            'actions': {
                'signup': 'signup',
                'login': 'login',
                'startReview': 'start_review',
                'requestApproval': 'request_approval',
            },
        }
    )


def home(request):
    """Send browser visits to the BriefReady frontend."""
    return HttpResponseRedirect(settings.FRONTEND_URL + '/')


@require_GET
def health_check(request):
    """Report service availability without exposing secrets."""
    return _json_response(
        {
            'status': 'ok',
            'api_configured': bool(settings.LLM_API_KEY),
            'email_configured': bool(settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD),
            'model': settings.LLM_MODEL,
        }
    )


@require_GET
def models_list(request):
    """Return configured model metadata for OpenAI-compatible health probes."""
    return _json_response(
        {
            'object': 'list',
            'data': [
                {
                    'id': settings.LLM_MODEL,
                    'object': 'model',
                    'created': 0,
                    'owned_by': 'briefready',
                }
            ],
        }
    )


# ---------------------------------------------------------------------------
# Authentication (opaque bearer tokens stored hashed in PostgreSQL)
# ---------------------------------------------------------------------------


def _otp_challenge_response(email, purpose):
    return _json_response(
        {
            'verification_required': True,
            'email': email,
            'purpose': purpose,
            'expires_in_seconds': settings.OTP_TTL_SECONDS,
            'resend_after_seconds': settings.OTP_RESEND_COOLDOWN_SECONDS,
        },
        status=202,
    )


def _otp_error_response(exc):
    if isinstance(exc, OTPRateLimited):
        logger.info('OTP request rate-limited retry_after_s=%s', exc.retry_after)
        return _json_response(
            {
                'error': f'Please wait {exc.retry_after} seconds before requesting another code.',
                'retry_after_seconds': exc.retry_after,
            },
            status=429,
        )
    if isinstance(exc, OTPDeliveryError):
        logger.exception('Could not send verification email')
        return _error('Could not send the verification email. Please try again.', 503)
    return _error('Could not process the verification code. Please try again.', 400)


@csrf_exempt
@require_POST
def register(request):
    logger.info('Registration request received')
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    name = payload.get('name')
    email = payload.get('email')
    password = payload.get('password')
    confirm_password = payload.get('confirm_password')

    if not isinstance(name, str) or len(name.strip()) < 2:
        return _error('Enter your name to create an account.', 400)
    name = name.strip()[:150]
    if not isinstance(email, str):
        return _error(INVALID_EMAIL_ERROR, 400)
    email = email.strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return _error(INVALID_EMAIL_ERROR, 400)
    if not isinstance(password, str) or len(password) < 6:
        return _error('Password must be at least 6 characters.', 400)
    if confirm_password is not None and confirm_password != password:
        return _error('Passwords do not match.', 400)
    try:
        validate_password(password)
    except ValidationError as exc:
        return _error(' '.join(exc.messages), 400)

    captcha_error = _verify_captcha(payload, 'signup')
    if captcha_error:
        return captcha_error

    existing = User.objects.filter(email__iexact=email).first() or User.objects.filter(
        username__iexact=email
    ).first()
    if existing is not None and existing.is_active:
        logger.info('Registration rejected reason=account_active')
        return _error('An account already exists for this email. Try signing in instead.', 409)

    try:
        with transaction.atomic():
            if existing is not None:
                user = existing
                user.username = email
                user.email = email
                user.first_name = name
                user.is_active = False
                user.set_password(password)
                user.save(update_fields=['username', 'email', 'first_name', 'is_active', 'password'])
            else:
                user = User.objects.create_user(
                    username=email,
                    email=email,
                    first_name=name,
                    password=password,
                    is_active=False,
                )
    except IntegrityError:
        logger.info('Registration rejected reason=integrity_error')
        return _error('An account already exists for this email. Try signing in instead.', 409)

    logger.info('Registration pending verification user_id=%s purpose=signup', user.id)
    try:
        issue_otp(user, EmailOTP.PURPOSE_SIGNUP)
    except (OTPRateLimited, OTPDeliveryError) as exc:
        return _otp_error_response(exc)
    return _otp_challenge_response(email, EmailOTP.PURPOSE_SIGNUP)


@csrf_exempt
@require_POST
def login(request):
    logger.info('Login request received')
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    email = payload.get('email')
    password = payload.get('password')
    if not isinstance(email, str) or not isinstance(password, str):
        return _error('Enter your email and password.', 400)
    email = email.strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return _error(INVALID_EMAIL_ERROR, 400)

    captcha_error = _verify_captcha(payload, 'login')
    if captcha_error:
        return captcha_error

    user = authenticate(request, username=email, password=password)
    if user is None:
        logger.warning('Login rejected reason=invalid_credentials')
        return _error('Invalid email or password.', 401)
    logger.info('Login password accepted user_id=%s purpose=login', user.id)
    try:
        issue_otp(user, EmailOTP.PURPOSE_LOGIN)
    except (OTPRateLimited, OTPDeliveryError) as exc:
        return _otp_error_response(exc)
    return _otp_challenge_response(email, EmailOTP.PURPOSE_LOGIN)


@csrf_exempt
@require_POST
def verify_email_otp(request):
    logger.info('OTP verification request received')
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    email = payload.get('email')
    purpose = payload.get('purpose')
    code = payload.get('code')
    if not isinstance(email, str) or not isinstance(purpose, str) or not isinstance(code, str):
        return _error('Enter the verification code from your email.', 400)
    if purpose not in (EmailOTP.PURPOSE_SIGNUP, EmailOTP.PURPOSE_LOGIN):
        return _error('Invalid verification request.', 400)
    email = email.strip().lower()
    code = code.strip().replace(' ', '')
    if len(code) != 6 or not code.isdigit():
        return _error('Enter the 6-digit verification code.', 400)

    user = User.objects.filter(email__iexact=email).first() or User.objects.filter(
        username__iexact=email
    ).first()
    if user is None:
        logger.warning('OTP verification rejected reason=user_not_found purpose=%s', purpose)
        return _error('Incorrect or expired verification code.', 400)

    try:
        verified_user = verify_otp(user, purpose, code)
    except OTPVerificationError as exc:
        return _error(str(exc), 400)

    token, _ = AuthToken.issue(verified_user)
    if purpose == EmailOTP.PURPOSE_SIGNUP:
        try:
            send_welcome_email(verified_user)
        except Exception:
            logger.exception('Welcome email delivery failed user_id=%s', verified_user.id)
    logger.info('OTP verification succeeded user_id=%s purpose=%s token_issued=true', verified_user.id, purpose)
    return _json_response({'token': token, 'user': _serialize_user(verified_user)})


@csrf_exempt
@require_POST
def resend_otp(request):
    logger.info('OTP resend request received')
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    email = payload.get('email')
    purpose = payload.get('purpose')
    if not isinstance(email, str) or purpose not in (
        EmailOTP.PURPOSE_SIGNUP,
        EmailOTP.PURPOSE_LOGIN,
        EmailOTP.PURPOSE_PASSWORD_RESET,
    ):
        return _error('Invalid verification request.', 400)
    email = email.strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return _error(INVALID_EMAIL_ERROR, 400)

    user = User.objects.filter(email__iexact=email).first() or User.objects.filter(
        username__iexact=email
    ).first()
    if user is None:
        logger.info('OTP resend rejected reason=no_pending_verification purpose=%s', purpose)
        return _error('No pending verification was found for this email.', 400)
    if purpose == EmailOTP.PURPOSE_SIGNUP and user.is_active:
        logger.info('OTP resend rejected reason=already_verified user_id=%s purpose=signup', user.id)
        return _error('This email is already verified. Sign in instead.', 409)
    if purpose == EmailOTP.PURPOSE_LOGIN and not user.is_active:
        logger.info('OTP resend rejected reason=account_inactive user_id=%s purpose=login', user.id)
        return _error('This account is not verified. Create an account first.', 409)
    if purpose == EmailOTP.PURPOSE_PASSWORD_RESET and not user.is_active:
        logger.info(
            'OTP resend rejected reason=account_inactive user_id=%s purpose=password_reset',
            user.id,
        )
        return _error('No pending verification was found for this email.', 400)

    logger.info('OTP resend issuing user_id=%s purpose=%s', user.id, purpose)
    try:
        issue_otp(user, purpose)
    except (OTPRateLimited, OTPDeliveryError) as exc:
        return _otp_error_response(exc)
    return _otp_challenge_response(email, purpose)


@require_GET
def me(request):
    user, error_response = _auth_required(request)
    if error_response:
        return error_response
    return _json_response({'user': _serialize_user(user)})


@csrf_exempt
@require_POST
def change_password(request):
    current_token, user = _resolve_auth(request)
    if user is None:
        return _error('Sign in to continue.', 401)

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    current_password = payload.get('current_password')
    new_password = payload.get('new_password')
    confirm_password = payload.get('confirm_password')

    if not isinstance(current_password, str) or not current_password:
        return _error('Enter your current password.', 400)
    if not isinstance(new_password, str) or len(new_password) < 6:
        return _error('New password must be at least 6 characters.', 400)
    if confirm_password is not None and confirm_password != new_password:
        return _error('New passwords do not match.', 400)
    if not user.check_password(current_password):
        logger.warning('Password change rejected reason=invalid_current_password user_id=%s', user.id)
        return _error('Current password is incorrect.', 400)
    if current_password == new_password:
        return _error('Choose a new password that is different from your current one.', 400)

    try:
        validate_password(new_password, user=user)
    except ValidationError as exc:
        return _error(' '.join(exc.messages), 400)

    user.set_password(new_password)
    user.save(update_fields=['password'])
    AuthToken.objects.filter(user=user).exclude(pk=current_token.pk).delete()
    logger.info('Password changed user_id=%s other_tokens_revoked=true', user.id)
    return _json_response({'ok': True, 'message': 'Your password has been updated.'})


@csrf_exempt
@require_POST
def request_password_reset(request):
    logger.info('Password reset request received')
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    email = payload.get('email')
    if not isinstance(email, str):
        return _error(INVALID_EMAIL_ERROR, 400)
    email = email.strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return _error(INVALID_EMAIL_ERROR, 400)

    user = User.objects.filter(email__iexact=email, is_active=True).first() or User.objects.filter(
        username__iexact=email, is_active=True
    ).first()
    if user is None:
        logger.info('Password reset requested reason=no_active_account')
        return _otp_challenge_response(email, EmailOTP.PURPOSE_PASSWORD_RESET)

    try:
        issue_otp(user, EmailOTP.PURPOSE_PASSWORD_RESET)
    except (OTPRateLimited, OTPDeliveryError) as exc:
        return _otp_error_response(exc)
    return _otp_challenge_response(email, EmailOTP.PURPOSE_PASSWORD_RESET)


@csrf_exempt
@require_POST
def reset_password_with_otp(request):
    logger.info('Password reset submission received')
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    email = payload.get('email')
    code = payload.get('code')
    new_password = payload.get('new_password')
    confirm_password = payload.get('confirm_password')

    if not isinstance(email, str):
        return _error(INVALID_EMAIL_ERROR, 400)
    email = email.strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return _error(INVALID_EMAIL_ERROR, 400)
    if not isinstance(code, str):
        return _error('Enter the 6-digit verification code.', 400)
    code = code.strip().replace(' ', '')
    if len(code) != 6 or not code.isdigit():
        return _error('Enter the 6-digit verification code.', 400)
    if not isinstance(new_password, str) or len(new_password) < 6:
        return _error('New password must be at least 6 characters.', 400)
    if confirm_password is not None and confirm_password != new_password:
        return _error('New passwords do not match.', 400)

    user = User.objects.filter(email__iexact=email, is_active=True).first() or User.objects.filter(
        username__iexact=email, is_active=True
    ).first()
    if user is None:
        logger.info('Password reset rejected reason=no_active_account')
        return _error('Incorrect or expired verification code.', 400)

    if user.check_password(new_password):
        return _error('Choose a new password that is different from your current one.', 400)
    try:
        validate_password(new_password, user=user)
    except ValidationError as exc:
        return _error(' '.join(exc.messages), 400)

    try:
        verify_otp(user, EmailOTP.PURPOSE_PASSWORD_RESET, code)
    except OTPVerificationError as exc:
        return _error(str(exc), 400)

    current_token, current_user = _resolve_auth(request)
    preserve_current_session = bool(
        current_token is not None and current_user is not None and current_user.pk == user.pk
    )

    user.set_password(new_password)
    user.save(update_fields=['password'])
    tokens = AuthToken.objects.filter(user=user)
    if preserve_current_session:
        tokens = tokens.exclude(pk=current_token.pk)
    tokens.delete()
    EmailOTP.objects.filter(user=user).delete()
    logger.info(
        'Password reset completed user_id=%s current_session_preserved=%s tokens_revoked=true',
        user.id,
        preserve_current_session,
    )
    return _json_response(
        {
            'ok': True,
            'message': (
                'Your password has been reset.'
                if preserve_current_session
                else 'Your password has been reset. Sign in with your new password.'
            ),
        }
    )


@csrf_exempt
@require_POST
def logout(request):
    raw_token = _raw_bearer_token(request)
    if not raw_token:
        logger.info('Logout processed with no bearer token')
        return _json_response({'ok': True})
    deleted, _ = AuthToken.objects.filter(key_hash=hash_token(raw_token)).delete()
    logger.info('Logout processed tokens_revoked=%s', deleted)
    return _json_response({'ok': True})


# ---------------------------------------------------------------------------
# Permanent storage (PostgreSQL, scoped to the authenticated account)
# ---------------------------------------------------------------------------


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def saved_requests(request):
    user, error_response = _auth_required(request)
    if error_response:
        return error_response

    if request.method == 'GET':
        items = list(SavedRequest.objects.filter(user=user).order_by('-created_at')[:50])
        logger.info('Saved requests listed user_id=%s count=%s', user.id, len(items))
        return _json_response({'results': [_serialize_saved_request(item) for item in items]})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response
    text, error_response = _validated_request_text(payload)
    if error_response:
        return error_response

    item = SavedRequest.objects.create(user=user, text=text)
    logger.info('Saved request created user_id=%s request_id=%s chars=%s', user.id, item.id, len(text))
    return _json_response({'result': _serialize_saved_request(item)}, status=201)


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def saved_analyses(request):
    user, error_response = _auth_required(request)
    if error_response:
        return error_response

    if request.method == 'GET':
        items = list(
            SavedAnalysis.objects.filter(user=user, deleted_at__isnull=True).order_by('-updated_at')[:50]
        )
        logger.info('Saved analyses listed user_id=%s count=%s', user.id, len(items))
        return _json_response({'results': [_serialize_chat(item) for item in items]})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response
    text, error_response = _validated_request_text(payload)
    if error_response:
        return error_response

    analysis = payload.get('analysis')
    if not isinstance(analysis, dict) or not analysis:
        return _error('A completed analysis is required.', 400)
    try:
        messages = sanitize_messages(payload.get('messages', []))
        name = sanitize_chat_name(payload.get('name')) or default_chat_name(messages)
    except ValueError as exc:
        return _error(str(exc), 400)
    analysis_text = payload.get('analysisText')
    if not isinstance(analysis_text, str) or not analysis_text.strip():
        analysis_text = text
    analysis_text = analysis_text.strip()
    if len(analysis_text) > settings.LLM_MAX_INPUT_CHARS:
        return _error('Analysis source text exceeds the allowed length.', 400)

    item = SavedAnalysis.objects.create(
        user=user,
        name=name,
        text=text,
        messages=messages,
        analysis=analysis,
        analysis_text=analysis_text,
    )
    logger.info(
        'Saved analysis created user_id=%s analysis_id=%s messages=%s chars=%s',
        user.id,
        item.id,
        len(messages),
        len(text),
    )
    return _json_response({'result': _serialize_chat(item)}, status=201)


# ---------------------------------------------------------------------------
# Named chats (PostgreSQL, autosaved per signed-in account)
# ---------------------------------------------------------------------------


@require_GET
def chats(request):
    user, error_response = _auth_required(request)
    if error_response:
        return error_response
    items = list(
        SavedAnalysis.objects.filter(user=user, deleted_at__isnull=True).order_by('-updated_at')[:50]
    )
    logger.info('Chats listed user_id=%s count=%s', user.id, len(items))
    return _json_response({'results': [_serialize_chat(item) for item in items]})


@require_GET
def trashed_chats(request):
    user, error_response = _auth_required(request)
    if error_response:
        return error_response
    items = list(
        SavedAnalysis.objects.filter(user=user, deleted_at__isnull=False).order_by(
            '-deleted_at', '-updated_at'
        )[:50]
    )
    logger.info('Trashed chats listed user_id=%s count=%s', user.id, len(items))
    return _json_response({'results': [_serialize_chat(item) for item in items]})


@csrf_exempt
@require_http_methods(['GET', 'PUT', 'DELETE'])
def chat_detail(request, session_id):
    user, error_response = _auth_required(request)
    if error_response:
        return error_response

    if request.method == 'GET':
        item = SavedAnalysis.objects.filter(
            user=user, session_id=session_id, deleted_at__isnull=True
        ).first()
        if item is None:
            return _error('This chat does not exist.', 404)
        return _json_response({'chat': _serialize_chat(item)})

    if request.method == 'DELETE':
        item = SavedAnalysis.objects.filter(user=user, session_id=session_id).first()
        if item is None:
            return _error('This chat does not exist.', 404)
        permanent = request.GET.get('permanent', '').strip().lower() in {'1', 'true', 'yes'}
        if permanent:
            deleted, _ = SavedAnalysis.objects.filter(user=user, session_id=session_id).delete()
            logger.info(
                'Chat permanently deleted user_id=%s session_id=%s deleted=%s',
                user.id,
                session_id,
                deleted,
            )
        else:
            if item.deleted_at is None:
                item.deleted_at = timezone.now()
                item.save(update_fields=['deleted_at', 'updated_at'])
            logger.info('Chat moved to trash user_id=%s session_id=%s', user.id, session_id)
        try:
            delete_session_state(session_id)
        except ReviewSessionError:
            logger.warning('Could not clear temporary state for deleted chat session_id=%s', session_id)
        return _json_response({'ok': True, 'permanent': permanent})

    existing = SavedAnalysis.objects.filter(user=user, session_id=session_id).first()
    if existing is not None and existing.deleted_at is not None:
        return _error('This chat is in the trash. Restore it before saving changes.', 409)

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response
    try:
        state = sanitize_session_state(
            {
                'name': payload.get('name', ''),
                'messages': payload.get('messages'),
                'analysis': payload.get('analysis'),
                'analysisText': payload.get('analysisText', ''),
            }
        )
    except ValueError as exc:
        logger.info('Chat save rejected user_id=%s session_id=%s reason=%s', user.id, session_id, exc)
        return _error(str(exc), 400)

    messages = state['messages']
    if not messages:
        return _error('Add a client message before saving a chat.', 400)
    text = '\n\n'.join(message['text'] for message in messages)
    if len(text) > settings.LLM_MAX_INPUT_CHARS:
        return _error(
            f'Client request must be {settings.LLM_MAX_INPUT_CHARS:,} characters or fewer.',
            400,
        )

    try:
        with transaction.atomic():
            item, created = SavedAnalysis.objects.update_or_create(
                user=user,
                session_id=session_id,
                defaults={
                    'name': state['name'] or default_chat_name(messages),
                    'text': text,
                    'messages': messages,
                    'analysis': state['analysis'] or {},
                    'analysis_text': state['analysisText'],
                },
            )
    except IntegrityError:
        logger.info('Chat save conflicted user_id=%s session_id=%s', user.id, session_id)
        return _error('Could not save this chat. Please try again.', 409)

    logger.info(
        'Chat %s user_id=%s session_id=%s messages=%s has_analysis=%s',
        'created' if created else 'updated',
        user.id,
        session_id,
        len(messages),
        bool(state['analysis']),
    )
    return _json_response({'chat': _serialize_chat(item)}, status=201 if created else 200)


@csrf_exempt
@require_POST
def restore_chat(request, session_id):
    user, error_response = _auth_required(request)
    if error_response:
        return error_response
    item = SavedAnalysis.objects.filter(
        user=user, session_id=session_id, deleted_at__isnull=False
    ).first()
    if item is None:
        return _error('This chat is not in the trash.', 404)
    item.deleted_at = None
    item.save(update_fields=['deleted_at', 'updated_at'])
    logger.info('Chat restored user_id=%s session_id=%s', user.id, session_id)
    return _json_response({'chat': _serialize_chat(item)})


# ---------------------------------------------------------------------------
# Temporary storage (Redis, TTL-based active chats)
# ---------------------------------------------------------------------------


@csrf_exempt
@require_http_methods(['GET', 'PUT', 'DELETE'])
def review_session(request, session_id):
    if request.method == 'GET':
        try:
            state = load_session_state(session_id)
        except ReviewSessionError:
            logger.exception('Review session load failed session_id=%s', session_id)
            return _error('Temporary storage is unavailable. Please try again.', 503)
        if state is None:
            logger.info('Review session not found session_id=%s', session_id)
            return _error('This temporary review session has expired or does not exist.', 404)
        logger.debug(
            'Review session loaded session_id=%s messages=%s has_analysis=%s',
            session_id,
            len(state['messages']),
            bool(state['analysis']),
        )
        return _json_response(
            {
                'sessionId': str(session_id),
                **state,
                'expiresInSeconds': settings.REVIEW_SESSION_TTL_SECONDS,
            }
        )

    if request.method == 'DELETE':
        try:
            delete_session_state(session_id)
        except ReviewSessionError:
            logger.exception('Review session delete failed session_id=%s', session_id)
            return _error('Temporary storage is unavailable. Please try again.', 503)
        logger.info('Review session deleted session_id=%s', session_id)
        return _json_response({'ok': True})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response
    try:
        state = save_session_state(session_id, payload)
    except ValueError as exc:
        logger.info('Review session save rejected session_id=%s reason=%s', session_id, exc)
        return _error(str(exc), 400)
    except ReviewSessionError:
        logger.exception('Review session save failed session_id=%s', session_id)
        return _error('Temporary storage is unavailable. Please try again.', 503)
    logger.info(
        'Review session saved session_id=%s messages=%s has_analysis=%s',
        session_id,
        len(state['messages']),
        bool(state['analysis']),
    )
    return _json_response(
        {
            'sessionId': str(session_id),
            **state,
            'expiresInSeconds': settings.REVIEW_SESSION_TTL_SECONDS,
        }
    )


# ---------------------------------------------------------------------------
# Shareable client review links (public token, immutable submitted response)
# ---------------------------------------------------------------------------

MAX_CLIENT_REVIEW_ANALYSIS_BYTES = 400_000
MAX_CLIENT_ANSWER_CHARS = 2000
MAX_CLIENT_NOTE_CHARS = 3000
MAX_CLIENT_NAME_CHARS = 120


def _clean_client_line(value, label, limit, *, required=False):
    if value is None or value == '':
        if required:
            raise ValueError(f'{label} is required.')
        return ''
    if not isinstance(value, str):
        raise ValueError(f'{label} must be text.')
    cleaned = ' '.join(value.split()).strip()
    if required and not cleaned:
        raise ValueError(f'{label} is required.')
    if len(cleaned) > limit:
        raise ValueError(f'{label} must be {limit:,} characters or fewer.')
    return cleaned


def _clean_client_multiline(value, label, limit):
    if value is None or value == '':
        return ''
    if not isinstance(value, str):
        raise ValueError(f'{label} must be text.')
    cleaned = value.replace('\r\n', '\n').replace('\r', '\n').strip()
    if len(cleaned) > limit:
        raise ValueError(f'{label} must be {limit:,} characters or fewer.')
    return cleaned


def _serialize_client_review(link):
    is_submitted = link.status != ClientReviewLink.STATUS_PENDING
    history = []
    if isinstance(link.history, list):
        for entry in link.history:
            if not isinstance(entry, dict):
                continue
            history.append(
                {
                    'projectName': str(entry.get('projectName') or ''),
                    'status': str(entry.get('status') or ''),
                    'submittedAt': entry.get('submittedAt') or None,
                }
            )
    return {
        'token': link.token,
        'path': f'/review/{link.token}',
        'url': f"{settings.FRONTEND_URL.rstrip('/')}/review/{link.token}",
        'projectName': link.project_name,
        'analysis': link.analysis if isinstance(link.analysis, dict) else {},
        'status': link.status,
        'response': link.response if isinstance(link.response, dict) else {},
        'history': history,
        'notifyOnResponse': link.notify_on_response,
        'submittedAt': link.submitted_at.isoformat() if link.submitted_at else None,
        'updatedAt': link.updated_at.isoformat(),
        'canSubmit': not is_submitted,
    }


def _validated_client_review_snapshot(payload):
    raw_session_id = payload.get('sessionId')
    try:
        session_id = uuid.UUID(str(raw_session_id))
    except (ValueError, AttributeError, TypeError) as exc:
        raise ValueError('Invalid review session id.') from exc

    analysis = payload.get('analysis')
    if not isinstance(analysis, dict) or not analysis:
        raise ValueError('A completed analysis is required.')
    try:
        serialized = json.dumps(analysis, separators=(',', ':'))
    except (TypeError, ValueError) as exc:
        raise ValueError('Analysis could not be serialized.') from exc
    if len(serialized.encode('utf-8')) > MAX_CLIENT_REVIEW_ANALYSIS_BYTES:
        raise ValueError('Analysis payload is too large.')

    raw_name = payload.get('projectName')
    project_name = _clean_client_line(
        raw_name, 'Project name', MAX_CHAT_NAME_LIMIT, required=False
    )
    if not project_name:
        project_name = _clean_client_line(
            analysis.get('project_name') or analysis.get('project_type_detected'),
            'Project name',
            MAX_CHAT_NAME_LIMIT,
            required=False,
        )
    if not project_name:
        project_name = 'Client project review'

    return session_id, project_name, analysis


def _validated_client_review_response(payload):
    decision = payload.get('decision')
    if decision not in (
        ClientReviewLink.STATUS_APPROVED,
        ClientReviewLink.STATUS_CHANGES_REQUESTED,
        ClientReviewLink.STATUS_REJECTED,
    ):
        raise ValueError('Choose whether to approve, request changes, or reject the scope.')

    scope_confirmed = payload.get('scopeConfirmed')
    if scope_confirmed is None and decision != ClientReviewLink.STATUS_APPROVED:
        scope_confirmed = False
    if not isinstance(scope_confirmed, bool):
        raise ValueError('Confirm whether the scope is correct.')
    if decision == ClientReviewLink.STATUS_APPROVED and not scope_confirmed:
        raise ValueError('Confirm the scope before approving it.')

    scope_changes = _clean_client_multiline(
        payload.get('scopeChanges'), 'Scope changes', MAX_CLIENT_NOTE_CHARS
    )
    message = _clean_client_multiline(payload.get('message'), 'Message', MAX_CLIENT_NOTE_CHARS)
    if (
        decision in (ClientReviewLink.STATUS_CHANGES_REQUESTED, ClientReviewLink.STATUS_REJECTED)
        and not message
        and not scope_changes
    ):
        if decision == ClientReviewLink.STATUS_REJECTED:
            raise ValueError('Tell the project owner why you are rejecting this scope.')
        raise ValueError('Tell the project owner what needs to change.')

    return {
        'scopeConfirmed': scope_confirmed,
        'scopeChanges': scope_changes,
        'decision': decision,
        'clientName': _clean_client_line(
            payload.get('clientName'),
            'Your name',
            MAX_CLIENT_NAME_CHARS,
            required=True,
        ),
        'clientCompany': _clean_client_line(
            payload.get('clientCompany'),
            'Company',
            MAX_CLIENT_NAME_CHARS,
            required=False,
        ),
        'message': message,
    }


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def client_reviews(request):
    if request.method == 'GET':
        raw_session_id = request.GET.get('session_id') or request.GET.get('sessionId')
        try:
            session_id = uuid.UUID(str(raw_session_id))
        except (ValueError, AttributeError, TypeError):
            return _error('Invalid review session id.', 400)
        link = ClientReviewLink.objects.filter(session_id=session_id).first()
        if link is None:
            return _json_response({'review': None})
        return _json_response({'review': _serialize_client_review(link)})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response
    try:
        session_id, project_name, analysis = _validated_client_review_snapshot(payload)
    except ValueError as exc:
        return _error(str(exc), 400)

    notify_value = payload.get('notifyOnResponse')
    if notify_value is not None and not isinstance(notify_value, bool):
        return _error('notifyOnResponse must be true or false.', 400)

    _, user = _resolve_auth(request)
    if notify_value is True and user is None:
        return _error('Sign in to receive email notifications for client responses.', 401)
    if user is None:
        notify_value = False
    revise_requested = payload.get('revise') is True
    link = ClientReviewLink.objects.filter(session_id=session_id).first()
    creating_request = link is None
    revising_request = (
        link is not None
        and revise_requested
        and link.status != ClientReviewLink.STATUS_PENDING
    )
    if user is None and (creating_request or revising_request):
        captcha_error = _verify_captcha(payload, 'request_approval')
        if captcha_error:
            return captcha_error
    created = False
    revised = False
    if link is None:
        try:
            create_kwargs = {
                'session_id': session_id,
                'user': user,
                'project_name': project_name,
                'analysis': analysis,
            }
            if user is None:
                create_kwargs['notify_on_response'] = False
            elif notify_value is not None:
                create_kwargs['notify_on_response'] = notify_value
            link = ClientReviewLink.objects.create(**create_kwargs)
            created = True
        except IntegrityError:
            link = ClientReviewLink.objects.filter(session_id=session_id).first()
            if link is None:
                return _error('Could not create this final approval link. Please try again.', 409)
    elif link.status == ClientReviewLink.STATUS_PENDING:
        link.project_name = project_name
        link.analysis = analysis
        if user is None:
            link.notify_on_response = False
        elif notify_value is not None:
            link.notify_on_response = notify_value
        if user is not None and link.user_id is None:
            link.user = user
        link.save(
            update_fields=[
                'project_name',
                'analysis',
                'notify_on_response',
                'user',
                'updated_at',
            ]
        )
    elif revise_requested:
        history = list(link.history) if isinstance(link.history, list) else []
        history.append(
            {
                'projectName': link.project_name,
                'analysis': link.analysis,
                'status': link.status,
                'response': link.response,
                'submittedAt': link.submitted_at.isoformat() if link.submitted_at else None,
            }
        )
        link.history = history
        link.token = generate_client_review_token()
        link.project_name = project_name
        link.analysis = analysis
        link.response = {}
        link.status = ClientReviewLink.STATUS_PENDING
        link.submitted_at = None
        if user is None:
            link.notify_on_response = False
        elif notify_value is not None:
            link.notify_on_response = notify_value
        if user is not None and link.user_id is None:
            link.user = user
        link.save(
            update_fields=[
                'history',
                'token',
                'project_name',
                'analysis',
                'response',
                'status',
                'submitted_at',
                'notify_on_response',
                'user',
                'updated_at',
            ]
        )
        revised = True

    logger.info(
        'Client review link %s link_id=%s session_id=%s status=%s',
        'revised' if revised else 'created' if created else 'reused',
        link.id,
        link.session_id,
        link.status,
    )
    return _json_response(
        {'review': _serialize_client_review(link), 'created': created, 'revised': revised},
        status=201 if created else 200,
    )


@csrf_exempt
@require_http_methods(['GET', 'PATCH'])
def client_review_detail(request, token):
    link = ClientReviewLink.objects.filter(token=token).first()
    if link is None:
        return _error('This final approval link is invalid or no longer available.', 404)
    if request.method == 'GET':
        return _json_response({'review': _serialize_client_review(link)})

    user, auth_error = _auth_required(request)
    if auth_error:
        return auth_error
    if link.user_id is not None and link.user_id != user.id:
        return _error('You do not have permission to change this notification setting.', 403)
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response
    notify_value = payload.get('notifyOnResponse')
    if not isinstance(notify_value, bool):
        return _error('notifyOnResponse must be true or false.', 400)
    if link.status != ClientReviewLink.STATUS_PENDING:
        return _error('This approval request is no longer waiting for a response.', 409)
    link.notify_on_response = notify_value
    if link.user_id is None:
        link.user = user
    link.save(update_fields=['notify_on_response', 'user', 'updated_at'])
    logger.info(
        'Client review notify setting updated link_id=%s notify=%s',
        link.id,
        notify_value,
    )
    return _json_response({'review': _serialize_client_review(link)})


@csrf_exempt
@require_POST
def client_review_cancel(request, token):
    try:
        with transaction.atomic():
            link = ClientReviewLink.objects.select_for_update().filter(token=token).first()
            if link is None:
                return _error('This final approval link is invalid or no longer available.', 404)
            if link.status != ClientReviewLink.STATUS_PENDING:
                return _error('This approval request can no longer be cancelled.', 409)
            link.status = ClientReviewLink.STATUS_CANCELLED
            link.response = {}
            link.submitted_at = None
            link.save(update_fields=['status', 'response', 'submitted_at', 'updated_at'])
    except ClientReviewLink.DoesNotExist:
        return _error('This final approval link is invalid or no longer available.', 404)

    logger.info('Client review cancelled link_id=%s', link.id)
    return _json_response(
        {
            'review': _serialize_client_review(link),
            'message': 'The final approval request was cancelled.',
        }
    )


@csrf_exempt
@require_POST
def client_review_submit(request, token):
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    try:
        with transaction.atomic():
            link = ClientReviewLink.objects.select_for_update().filter(token=token).first()
            if link is None:
                return _error('This final approval link is invalid or no longer available.', 404)
            if link.status != ClientReviewLink.STATUS_PENDING:
                return _error('This approval response has already been submitted.', 409)
            try:
                response = _validated_client_review_response(payload)
            except ValueError as exc:
                return _error(str(exc), 400)
            link.response = response
            link.status = response['decision']
            link.submitted_at = timezone.now()
            link.save(update_fields=['response', 'status', 'submitted_at', 'updated_at'])
    except ClientReviewLink.DoesNotExist:
        return _error('This final approval link is invalid or no longer available.', 404)

    logger.info(
        'Client review submitted link_id=%s status=%s decision=%s',
        link.id,
        link.status,
        response['decision'],
    )
    if link.notify_on_response:
        try:
            notify_client_review_status_task.delay(link.id)
        except (KombuOperationalError, ConnectionError, OSError):
            # Keep the notification resilient even if the broker is down:
            # fall back to sending directly instead of losing the email.
            logger.exception(
                'Could not enqueue client review status email link_id=%s', link.id
            )
            try:
                send_client_review_status_email(link)
            except Exception:
                logger.exception(
                    'Client review status email failed link_id=%s user_id=%s status=%s',
                    link.id,
                    link.user_id,
                    link.status,
                )
    return _json_response(
        {
            'review': _serialize_client_review(link),
            'message': 'Your review has been sent to the project owner.',
        }
    )


# ---------------------------------------------------------------------------
# Asynchronous analysis queue (Celery worker + Redis broker/result backend)
# ---------------------------------------------------------------------------


@csrf_exempt
@require_POST
def analyze_request(request):
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response
    text, error_response = _validated_request_text(payload)
    if error_response:
        return error_response

    _, user = _resolve_auth(request)
    if user is None:
        captcha_error = _verify_captcha(payload, 'start_review')
        if captcha_error:
            return captcha_error

    try:
        task = analyze_request_task.delay(text)
    except (KombuOperationalError, ConnectionError, OSError):
        logger.exception('Could not enqueue analysis task')
        return _error('The analysis queue is unavailable. Please try again.', 503)

    logger.info(
        'Analysis queued task_id=%s chars=%s user_id=%s',
        task.id,
        len(text),
        user.id if user else 'guest',
    )
    return _json_response({'task_id': task.id, 'status': 'pending'}, status=202)


@require_GET
def analyze_status(request, task_id):
    result = AsyncResult(task_id, app=celery_app)
    state = result.state

    if state in ('PENDING', 'RECEIVED', 'RETRY'):
        logger.debug('Analysis status task_id=%s state=%s', task_id, state)
        return _json_response({'task_id': task_id, 'status': 'pending'}, status=202)
    if state == 'STARTED':
        logger.debug('Analysis status task_id=%s state=%s', task_id, state)
        return _json_response({'task_id': task_id, 'status': 'running'}, status=202)
    if state == 'SUCCESS':
        payload = result.result
        if isinstance(payload, dict) and payload.get('ok') and payload.get('analysis'):
            logger.info('Analysis status completed task_id=%s', task_id)
            return _json_response(
                {'task_id': task_id, 'status': 'completed', 'analysis': payload['analysis']}
            )
        message = (
            payload.get('error')
            if isinstance(payload, dict) and payload.get('error')
            else 'The analysis service could not complete this request. Please try again.'
        )
        logger.warning('Analysis status failed task_id=%s error=%s', task_id, message)
        return _json_response({'task_id': task_id, 'status': 'failed', 'error': message}, status=502)

    logger.error('Analysis task %s failed with state %s', task_id, state)
    return _json_response(
        {
            'task_id': task_id,
            'status': 'failed',
            'error': 'The analysis service could not complete this request. Please try again.',
        },
        status=502,
    )
