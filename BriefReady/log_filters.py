"""Logging filters for noisy infrastructure probes."""

import re

_PROBE_PATHS = re.compile(
    r'^(?:"GET )?(?:(?:Not Found: )?/)?'
    r'(?:(?:api/)?health|v1/models)/?(?: HTTP/[0-9.]+"|$)'
)


class QuietProbeFilter:
    """Drop access-log records caused by recurring health/model probes."""

    def filter(self, record):
        message = record.getMessage()
        if message.startswith('"GET /'):
            request = message.split('"', 2)[1]
            path = request.split(' ', 1)[0]
            return path.rstrip('/') not in {
                '/health',
                '/api/health',
                '/v1/models',
            }
        if message.startswith('Not Found: '):
            path = message.removeprefix('Not Found: ').strip().rstrip('/')
            return path not in {'/health', '/api/health', '/v1/models'}
        return True
