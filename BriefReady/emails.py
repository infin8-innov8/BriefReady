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
