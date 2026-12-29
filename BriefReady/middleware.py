"""Request-level logging shared by the Django web process."""

import logging
import time

logger = logging.getLogger('BriefReady.requests')


class RequestLoggingMiddleware:
    """Log each API request outcome and duration without logging client text."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not request.path.startswith('/api/'):
            return self.get_response(request)

        started = time.monotonic()
        try:
            response = self.get_response(request)
        except Exception:
            elapsed_ms = (time.monotonic() - started) * 1000
            logger.exception(
                'API %s %s crashed status=500 duration_ms=%.1f',
                request.method,
                request.path,
                elapsed_ms,
            )
            raise

        elapsed_ms = (time.monotonic() - started) * 1000
        status = response.status_code
        level = logging.ERROR if status >= 500 else logging.WARNING if status >= 400 else logging.INFO
        logger.log(
            level,
            'API %s %s status=%s duration_ms=%.1f',
            request.method,
            request.path,
            status,
            elapsed_ms,
        )
        return response
