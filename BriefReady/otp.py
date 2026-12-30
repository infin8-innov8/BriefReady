"""One-time email verification codes sent through Django's email backend."""

import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.utils.html import escape

from .models import EmailOTP

logger = logging.getLogger(__name__)


class OTPError(Exception):
    """Base error for OTP operations."""


class OTPRateLimited(OTPError):
    def __init__(self, retry_after):
        super().__init__('Please wait before requesting another code.')
        self.retry_after = max(1, int(retry_after))


class OTPDeliveryError(OTPError):
    pass


class OTPVerificationError(OTPError):
    pass


def generate_code():
    return f'{secrets.randbelow(1_000_000):06d}'


def hash_code(code):
    return salted_hmac('briefready.email-otp', code).hexdigest()


def _send_email(user, code, purpose):
    if purpose == EmailOTP.PURPOSE_SIGNUP:
        subject = 'Verify your BriefReady email'
        action = 'finish creating your BriefReady account'
    elif purpose == EmailOTP.PURPOSE_PASSWORD_RESET:
        subject = 'Reset your BriefReady password'
        action = 'reset your BriefReady password'
    else:
        subject = 'Your BriefReady sign-in code'
        action = 'sign in to BriefReady'

    name = (user.first_name or 'there').strip()
    minutes = max(1, settings.OTP_TTL_SECONDS // 60)
    text_body = (
        f'Hi {name},\n\n'
        f'Your BriefReady verification code is {code}.\n\n'
        f'Enter this 6-digit code to {action}. It expires in {minutes} minutes.\n'
        "If you didn't request this, you can safely ignore this email.\n"
    )
    html_body = (
        '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#10263d;">'
        f'<p>Hi {escape(name)},</p>'
        f'<p>Your BriefReady verification code is:</p>'
        '<p style="font-size:30px;font-weight:700;letter-spacing:8px;color:#1f7a8c;">'
        f'{code}</p>'
        f'<p>Enter this 6-digit code to {escape(action)}. '
        f'It expires in {minutes} minutes.</p>'
        "<p>If you didn't request this, you can safely ignore this email.</p>"
        '<p style="color:#64748b;font-size:12px;">BriefReady</p>'
        '</div>'
    )
    message = EmailMultiAlternatives(
        subject,
        text_body,
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )
    message.attach_alternative(html_body, 'text/html')
    try:
        message.send(fail_silently=False)
    except Exception as exc:
        logger.exception(
            'OTP email delivery failed user_id=%s purpose=%s',
            user.id,
            purpose,
        )
        raise OTPDeliveryError('Could not send the verification email.') from exc
    logger.info('OTP email sent user_id=%s purpose=%s', user.id, purpose)


def issue_otp(user, purpose):
    now = timezone.now()
    existing = EmailOTP.objects.filter(user=user, purpose=purpose).first()
    if existing is not None:
        elapsed = (now - existing.created_at).total_seconds()
        if elapsed < settings.OTP_RESEND_COOLDOWN_SECONDS:
            retry_after = settings.OTP_RESEND_COOLDOWN_SECONDS - elapsed
            logger.info(
                'OTP request rate-limited user_id=%s purpose=%s retry_after_s=%.0f',
                user.id,
                purpose,
                retry_after,
            )
            raise OTPRateLimited(retry_after)

    code = generate_code()
    EmailOTP.objects.filter(user=user, purpose=purpose).delete()
    otp = EmailOTP.objects.create(
        user=user,
        purpose=purpose,
        code_hash=hash_code(code),
        expires_at=now + timedelta(seconds=settings.OTP_TTL_SECONDS),
    )
    try:
        _send_email(user, code, purpose)
    except OTPDeliveryError:
        otp.delete()
        logger.warning('OTP issuance rolled back user_id=%s purpose=%s', user.id, purpose)
        raise
    logger.info('OTP issued user_id=%s purpose=%s', user.id, purpose)
    return otp


def verify_otp(user, purpose, code):
    otp = EmailOTP.objects.filter(user=user, purpose=purpose).first()
    if otp is None:
        logger.info('OTP verification failed user_id=%s purpose=%s reason=missing', user.id, purpose)
        raise OTPVerificationError('Request a new verification code.')
    if otp.expires_at <= timezone.now():
        otp.delete()
        logger.info('OTP verification failed user_id=%s purpose=%s reason=expired', user.id, purpose)
        raise OTPVerificationError('This verification code has expired. Request a new one.')
    if otp.attempts >= settings.OTP_MAX_ATTEMPTS:
        logger.warning('OTP verification blocked user_id=%s purpose=%s reason=attempt_limit', user.id, purpose)
        raise OTPVerificationError('Too many incorrect attempts. Request a new code.')
    if not constant_time_compare(otp.code_hash, hash_code(code)):
        otp.attempts += 1
        otp.save(update_fields=['attempts'])
        remaining = settings.OTP_MAX_ATTEMPTS - otp.attempts
        logger.info(
            'OTP verification failed user_id=%s purpose=%s reason=incorrect attempts=%s remaining=%s',
            user.id,
            purpose,
            otp.attempts,
            max(0, remaining),
        )
        if remaining <= 0:
            raise OTPVerificationError('Too many incorrect attempts. Request a new code.')
        suffix = 'attempt' if remaining == 1 else 'attempts'
        raise OTPVerificationError(f'Incorrect verification code. {remaining} {suffix} remaining.')

    otp.delete()
    if purpose == EmailOTP.PURPOSE_SIGNUP and not user.is_active:
        user.is_active = True
        user.save(update_fields=['is_active'])
    if not user.is_active:
        logger.warning('OTP verified for inactive user_id=%s purpose=%s', user.id, purpose)
        raise OTPVerificationError('This account is not active. Contact support.')
    logger.info('OTP verified user_id=%s purpose=%s', user.id, purpose)
    return user
