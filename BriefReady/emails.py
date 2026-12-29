"""Branded transactional emails for BriefReady."""

import logging
from email.mime.image import MIMEImage
from pathlib import Path

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone

logger = logging.getLogger(__name__)

WELCOME_LOGO_PATH = (
    Path(__file__).resolve().parent / 'static' / 'emails' / 'briefready-logo.png'
)
WELCOME_LOGO_CID = 'briefready-logo'
WELCOME_SUBJECT = 'Welcome to BriefReady — your account is ready'


def _display_name(user):
    return (user.first_name or '').strip() or 'there'


def send_welcome_email(user):
    """Send the branded welcome email after a new account is verified."""
    context = {
        'name': _display_name(user),
        'frontend_url': settings.FRONTEND_URL,
        'year': timezone.now().year,
    }
    text_body = render_to_string('emails/welcome.txt', context)
    html_body = render_to_string('emails/welcome.html', context)

    message = EmailMultiAlternatives(
        WELCOME_SUBJECT,
        text_body,
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )
    # Inline CID image in a multipart/related message so the logo appears even
    # when the recipient's mail client blocks remote images.
    message.mixed_subtype = 'related'
    message.attach_alternative(html_body, 'text/html')

    logo = MIMEImage(WELCOME_LOGO_PATH.read_bytes(), _subtype='png')
    logo.add_header('Content-ID', f'<{WELCOME_LOGO_CID}>')
    logo.add_header(
        'Content-Disposition',
        'inline',
        filename='briefready-logo.png',
    )
    message.attach(logo)

    message.send(fail_silently=False)
    logger.info('Welcome email sent user_id=%s', user.id)
