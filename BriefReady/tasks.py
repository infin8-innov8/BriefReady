"""Background jobs for slow LLM analysis calls."""

import logging

from celery import shared_task

from .analysis import AnalysisConfigurationError, AnalysisError, analyze_client_request

logger = logging.getLogger(__name__)


@shared_task(bind=True, name='BriefReady.analyze_client_request')
def analyze_request_task(self, text):
    try:
        analysis = analyze_client_request(text)
    except AnalysisConfigurationError:
        logger.exception('Analysis API is not configured')
        return {'ok': False, 'error': 'The analysis service is not configured.'}
    except AnalysisError:
        logger.exception('Analysis API failed')
        return {
            'ok': False,
            'error': 'The analysis service could not complete this request. Please try again.',
        }
    except Exception:
        logger.exception('Unexpected analysis error')
        return {
            'ok': False,
            'error': 'The analysis service could not complete this request. Please try again.',
        }
    return {'ok': True, 'analysis': analysis}
