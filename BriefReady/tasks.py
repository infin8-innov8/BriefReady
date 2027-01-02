"""Background jobs for slow LLM analysis calls."""

import logging
import time

from celery import shared_task

from .analysis import AnalysisConfigurationError, AnalysisError, analyze_client_request

logger = logging.getLogger(__name__)


@shared_task(bind=True, name='BriefReady.analyze_client_request')
def analyze_request_task(self, text):
    task_id = getattr(self.request, 'id', None) or 'unknown'
    started = time.monotonic()
    logger.info('Analysis task started task_id=%s chars=%d', task_id, len(text))
    try:
        analysis = analyze_client_request(text)
    except AnalysisConfigurationError:
        logger.exception('Analysis task failed task_id=%s: API is not configured', task_id)
        return {'ok': False, 'error': 'The analysis service is not configured.'}
    except AnalysisError:
        logger.exception('Analysis task failed task_id=%s after %.1fs', task_id, time.monotonic() - started)
        return {
            'ok': False,
            'error': 'The analysis service could not complete this request. Please try again.',
        }
    except Exception:
        logger.exception('Analysis task crashed task_id=%s after %.1fs', task_id, time.monotonic() - started)
        return {
            'ok': False,
            'error': 'The analysis service could not complete this request. Please try again.',
        }
    logger.info(
        'Analysis task succeeded task_id=%s elapsed_s=%.1f confirmed=%d unclear=%d missing=%d',
        task_id,
        time.monotonic() - started,
        len(analysis['confirmed_requirements']),
        len(analysis['unclear_items']),
        len(analysis['missing_decisions_and_doubts']),
    )
    return {'ok': True, 'analysis': analysis}


@shared_task(name='BriefReady.notify_client_review_status')
def notify_client_review_status_task(link_id):
    """Send the client-review status email after the response is stored."""
    from .emails import send_client_review_status_email
    from .models import ClientReviewLink

    try:
        link = ClientReviewLink.objects.select_related('user').get(pk=link_id)
    except ClientReviewLink.DoesNotExist:
        logger.warning('Client review status email skipped: link_id=%s not found', link_id)
        return {'ok': False, 'error': 'not_found'}
    try:
        sent = send_client_review_status_email(link)
    except Exception:
        logger.exception(
            'Client review status email failed link_id=%s user_id=%s status=%s',
            link.id,
            link.user_id,
            link.status,
        )
        return {'ok': False, 'error': 'email_failed'}
    logger.info(
        'Client review status email task finished link_id=%s status=%s sent=%s',
        link.id,
        link.status,
        bool(sent),
    )
    return {'ok': True, 'sent': bool(sent)}
