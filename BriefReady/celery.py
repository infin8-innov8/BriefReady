"""Celery application for asynchronous BriefReady analysis jobs."""

import os

from celery import Celery

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'BriefReady.settings')

app = Celery('BriefReady')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()
