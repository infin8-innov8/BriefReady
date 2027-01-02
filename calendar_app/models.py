"""Persistent models for shared calendars, memberships, and events."""

import secrets
import uuid

from django.conf import settings
from django.db import models


def generate_invite_token():
    return secrets.token_urlsafe(32)


class Calendar(models.Model):
    COLOR_TEAL = 'teal'
    COLOR_AMBER = 'amber'
    COLOR_VIOLET = 'violet'
    COLOR_ROSE = 'rose'
    COLOR_BLUE = 'blue'
    COLOR_SLATE = 'slate'
    COLOR_CHOICES = [
        (COLOR_TEAL, 'Teal'),
        (COLOR_AMBER, 'Amber'),
        (COLOR_VIOLET, 'Violet'),
        (COLOR_ROSE, 'Rose'),
        (COLOR_BLUE, 'Blue'),
        (COLOR_SLATE, 'Slate'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True, default='')
    color = models.CharField(max_length=16, choices=COLOR_CHOICES, default=COLOR_TEAL)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='owned_calendars',
    )
    trashed_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name', 'created_at']

    def __str__(self):
        return self.name


class CalendarMembership(models.Model):
    ROLE_OWNER = 'owner'
    ROLE_EDITOR = 'editor'
    ROLE_VIEWER = 'viewer'
    ROLE_CHOICES = [
        (ROLE_OWNER, 'Owner'),
        (ROLE_EDITOR, 'Editor'),
        (ROLE_VIEWER, 'Viewer'),
    ]

    STATUS_PENDING = 'pending'
    STATUS_ACCEPTED = 'accepted'
    STATUS_REVOKED = 'revoked'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_ACCEPTED, 'Accepted'),
        (STATUS_REVOKED, 'Revoked'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    calendar = models.ForeignKey(
        Calendar,
        on_delete=models.CASCADE,
        related_name='memberships',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='calendar_memberships',
        null=True,
        blank=True,
    )
    email = models.EmailField(db_index=True)
    role = models.CharField(max_length=16, choices=ROLE_CHOICES, default=ROLE_VIEWER)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_PENDING)
    invite_token = models.CharField(
        max_length=64,
        unique=True,
        null=True,
        blank=True,
        default=None,
    )
    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='sent_calendar_invites',
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['calendar', 'email'],
                name='unique_calendar_member_email',
            )
        ]
        indexes = [
            models.Index(fields=['email', 'status']),
            models.Index(fields=['user', 'status']),
        ]

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.email} · {self.calendar_id} · {self.role}'


class Event(models.Model):
    TYPE_MEETING = 'meeting'
    TYPE_REVIEW = 'review'
    TYPE_DEADLINE = 'deadline'
    TYPE_FOCUS = 'focus'
    TYPE_FOLLOWUP = 'followup'
    TYPE_OTHER = 'other'
    TYPE_CHOICES = [
        (TYPE_MEETING, 'Meeting'),
        (TYPE_REVIEW, 'Review'),
        (TYPE_DEADLINE, 'Deadline'),
        (TYPE_FOCUS, 'Focus block'),
        (TYPE_FOLLOWUP, 'Follow-up'),
        (TYPE_OTHER, 'Other'),
    ]

    PRIORITY_HIGH = 'high'
    PRIORITY_MEDIUM = 'medium'
    PRIORITY_LOW = 'low'
    PRIORITY_CHOICES = [
        (PRIORITY_HIGH, 'High'),
        (PRIORITY_MEDIUM, 'Medium'),
        (PRIORITY_LOW, 'Low'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    calendar = models.ForeignKey(Calendar, on_delete=models.CASCADE, related_name='events')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    location = models.CharField(max_length=200, blank=True, default='')
    event_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_MEETING)
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default=PRIORITY_MEDIUM)
    start_at = models.DateTimeField(db_index=True)
    end_at = models.DateTimeField()
    all_day = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='created_events',
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['start_at', 'created_at']
        indexes = [
            models.Index(fields=['calendar', 'start_at', 'end_at']),
        ]

    def __str__(self):
        return self.title
