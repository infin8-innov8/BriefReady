"""Celery application for asynchronous BriefReady analysis jobs."""

import logging
import os

from celery import Celery
from celery.signals import worker_ready, worker_shutdown

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'BriefReady.settings')

app = Celery('BriefReady')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()


logger = logging.getLogger('BriefReady.celery')


@worker_ready.connect
def log_worker_ready(sender=None, **kwargs):
    from django.conf import settings

    logger.info(
        'Celery worker ready model=%s thinking=%s concurrency=%s',
        settings.LLM_MODEL,
        settings.LLM_ENABLE_THINKING,
        getattr(sender, 'concurrency', 'unknown') if sender is not None else 'unknown',
    )


@worker_shutdown.connect
def log_worker_shutdown(sender=None, **kwargs):
    logger.info('Celery worker shutting down')
