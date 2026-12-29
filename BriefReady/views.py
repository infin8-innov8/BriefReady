"""HTTP endpoints for the BriefReady analysis service."""

import json
import logging

from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .analysis import AnalysisConfigurationError, AnalysisError, analyze_client_request

logger = logging.getLogger(__name__)


def _json_response(payload, status=200):
    """Return JSON with no-store caching because requests may contain client data."""
    response = JsonResponse(payload, status=status)
    response['Cache-Control'] = 'no-store'
    return response


@require_GET
def health_check(request):
    """Report service availability without exposing secrets."""
    return _json_response(
        {
            'status': 'ok',
            'api_configured': bool(settings.LLM_API_KEY),
            'model': settings.LLM_MODEL,
        }
    )


@csrf_exempt
@require_POST
def analyze_request(request):
    """Validate a client request and return the normalized analysis payload."""
    try:
        payload = json.loads(request.body.decode('utf-8') or '{}')
    except (UnicodeDecodeError, json.JSONDecodeError):
        return _json_response({'error': 'Invalid JSON request body.'}, status=400)

    if not isinstance(payload, dict):
        return _json_response({'error': 'Request body must be a JSON object.'}, status=400)

    text = payload.get('text')
    if not isinstance(text, str) or not text.strip():
        return _json_response({'error': 'Paste the client request before continuing.'}, status=400)

    text = text.strip()
    if len(text) > settings.LLM_MAX_INPUT_CHARS:
        return _json_response(
            {
                'error': (
                    f'Client request must be {settings.LLM_MAX_INPUT_CHARS:,} characters or fewer.'
                )
            },
            status=400,
        )

    try:
        analysis = analyze_client_request(text)
    except AnalysisConfigurationError:
        logger.exception('Analysis API is not configured')
        return _json_response({'error': 'The analysis service is not configured.'}, status=503)
    except AnalysisError:
        logger.exception('Analysis API failed')
        return _json_response(
            {'error': 'The analysis service could not complete this request. Please try again.'},
            status=502,
        )
    except Exception:
        logger.exception('Unexpected analysis error')
        return _json_response(
            {'error': 'The analysis service could not complete this request. Please try again.'},
            status=502,
        )

    return _json_response({'analysis': analysis})
