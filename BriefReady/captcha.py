"""Server-side verification for self-hosted Cap CAPTCHA tokens."""

import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.conf import settings

logger = logging.getLogger(__name__)

MAX_TOKEN_LENGTH = 16384
MISSING_TOKEN_MESSAGE = 'Please complete the human verification before continuing.'
INVALID_TOKEN_MESSAGE = 'Human verification failed or expired. Please complete it again.'
UNAVAILABLE_MESSAGE = 'Human verification is temporarily unavailable. Please try again.'


class CaptchaVerificationError(Exception):
    """Raised when a CAPTCHA token cannot be accepted."""

    def __init__(self, message, *, status=400, code='invalid_token'):
        super().__init__(message)
        self.status = status
        self.code = code


def captcha_configured():
    return bool(settings.CAP_API_ENDPOINT and settings.CAP_SECRET_KEY)


def captcha_api_endpoint():
    if not captcha_configured():
        return ''
    return settings.CAP_API_ENDPOINT


def _siteverify_url():
    return f"{settings.CAP_API_ENDPOINT.rstrip('/')}/siteverify"


def _read_response(response):
    raw = response.read()
    try:
        return json.loads(raw.decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None


def verify_captcha(token, action):
    """Verify a single-use Cap token for the expected form action.

    Raises CaptchaVerificationError with an HTTP-friendly status and message.
    The secret and token are never logged.
    """
    if not captcha_configured():
        # Both CAP_* settings are empty only in intentionally isolated setups
        # such as local test runs; deployed environments set both together.
        return {'success': True, 'disabled': True}

    if not isinstance(token, str) or not token.strip():
        raise CaptchaVerificationError(MISSING_TOKEN_MESSAGE, status=400, code='missing_token')
    token = token.strip()
    if len(token) > MAX_TOKEN_LENGTH:
        raise CaptchaVerificationError(INVALID_TOKEN_MESSAGE, status=400, code='token_too_long')

    payload = json.dumps(
        {
            'secret': settings.CAP_SECRET_KEY,
            'response': token,
            'action': action,
        }
    ).encode('utf-8')
    request = Request(
        _siteverify_url(),
        data=payload,
        headers={
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        },
        method='POST',
    )

    try:
        with urlopen(request, timeout=settings.CAP_VERIFY_TIMEOUT_SECONDS) as response:
            status = response.status
            body = _read_response(response)
    except HTTPError as exc:
        status = exc.code
        body = _read_response(exc)
    except (URLError, TimeoutError, OSError) as exc:
        logger.warning(
            'CAPTCHA verification unavailable action=%s error_type=%s',
            action,
            type(exc).__name__,
        )
        raise CaptchaVerificationError(UNAVAILABLE_MESSAGE, status=503, code='unreachable') from exc

    if status == 200 and isinstance(body, dict) and body.get('success') is True:
        return body

    if status >= 500 or not isinstance(body, dict):
        logger.warning('CAPTCHA verification upstream error action=%s status=%s', action, status)
        raise CaptchaVerificationError(UNAVAILABLE_MESSAGE, status=503, code='upstream_error')

    upstream_error = str(body.get('error') or body.get('code') or 'rejected')[:160]
    logger.info(
        'CAPTCHA token rejected action=%s status=%s reason=%s',
        action,
        status,
        upstream_error,
    )
    raise CaptchaVerificationError(INVALID_TOKEN_MESSAGE, status=400, code='rejected')
