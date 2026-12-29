"""Redis-backed temporary storage for active client-message timelines."""

import json
import uuid

import redis
from django.conf import settings

KEY_PREFIX = 'briefready:review:'


class ReviewSessionError(Exception):
    """Raised when temporary review state cannot be read or written."""


def get_redis_client():
    return redis.Redis.from_url(
        settings.REVIEW_REDIS_URL,
        decode_responses=True,
        socket_connect_timeout=2,
        socket_timeout=2,
    )


def _key(session_id):
    return f'{KEY_PREFIX}{session_id}'


def sanitize_messages(value):
    if not isinstance(value, list):
        raise ValueError('Messages must be a list.')
    if len(value) > settings.REVIEW_SESSION_MAX_MESSAGES:
        raise ValueError('Too many messages in this review session.')

    cleaned = []
    total_chars = 0
    for item in value:
        if not isinstance(item, dict):
            raise ValueError('Each message must be an object.')
        text = item.get('text')
        if not isinstance(text, str) or not text.strip():
            raise ValueError('Each message must contain non-empty text.')
        text = text.strip()
        message_id = item.get('id')
        if not isinstance(message_id, str) or not message_id:
            raise ValueError('Each message must have an id.')
        created_at = item.get('createdAt')
        if not isinstance(created_at, str) or not created_at:
            raise ValueError('Each message must have a createdAt timestamp.')
        total_chars += len(text)
        if total_chars > settings.REVIEW_SESSION_MAX_CHARS:
            raise ValueError('The combined client wording exceeds the allowed length.')
        cleaned.append({'id': message_id, 'text': text, 'createdAt': created_at})
    return cleaned


def save_session_messages(session_id, messages):
    try:
        session_uuid = str(uuid.UUID(str(session_id)))
    except (ValueError, AttributeError) as exc:
        raise ValueError('Invalid review session id.') from exc

    cleaned = sanitize_messages(messages)
    payload = json.dumps(cleaned, separators=(',', ':'))
    if not cleaned:
        try:
            get_redis_client().delete(_key(session_uuid))
        except redis.RedisError as exc:
            raise ReviewSessionError('Temporary storage is unavailable.') from exc
        return []

    try:
        get_redis_client().set(
            _key(session_uuid),
            payload,
            ex=settings.REVIEW_SESSION_TTL_SECONDS,
        )
    except redis.RedisError as exc:
        raise ReviewSessionError('Temporary storage is unavailable.') from exc
    return cleaned


def load_session_messages(session_id):
    try:
        session_uuid = str(uuid.UUID(str(session_id)))
    except (ValueError, AttributeError) as exc:
        raise ValueError('Invalid review session id.') from exc

    try:
        stored = get_redis_client().get(_key(session_uuid))
    except redis.RedisError as exc:
        raise ReviewSessionError('Temporary storage is unavailable.') from exc
    if stored is None:
        return None
    try:
        messages = json.loads(stored)
    except json.JSONDecodeError:
        return None
    try:
        return sanitize_messages(messages)
    except ValueError:
        return None


def delete_session_messages(session_id):
    try:
        session_uuid = str(uuid.UUID(str(session_id)))
    except (ValueError, AttributeError) as exc:
        raise ValueError('Invalid review session id.') from exc
    try:
        get_redis_client().delete(_key(session_uuid))
    except redis.RedisError as exc:
        raise ReviewSessionError('Temporary storage is unavailable.') from exc
