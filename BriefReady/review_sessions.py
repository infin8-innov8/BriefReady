"""Redis-backed temporary storage for active chats and review state."""

import json
import uuid

import redis
from django.conf import settings

KEY_PREFIX = 'briefready:review:'
MAX_CHAT_NAME_CHARS = 80
MAX_ANALYSIS_BYTES = 400_000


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


def _session_uuid(session_id):
    try:
        return str(uuid.UUID(str(session_id)))
    except (ValueError, AttributeError) as exc:
        raise ValueError('Invalid review session id.') from exc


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


def sanitize_chat_name(value):
    if value is None:
        return ''
    if not isinstance(value, str):
        raise ValueError('Chat name must be text.')
    cleaned = ' '.join(value.split())
    if len(cleaned) > MAX_CHAT_NAME_CHARS:
        raise ValueError(f'Chat name must be {MAX_CHAT_NAME_CHARS} characters or fewer.')
    return cleaned


def default_chat_name(messages):
    first_text = next(
        (
            message['text']
            for message in messages
            if isinstance(message, dict) and isinstance(message.get('text'), str) and message['text'].strip()
        ),
        '',
    )
    collapsed = ' '.join(first_text.split())
    if len(collapsed) <= MAX_CHAT_NAME_CHARS:
        return collapsed
    return f'{collapsed[: MAX_CHAT_NAME_CHARS - 1].rstrip()}…'


def sanitize_analysis(value, analysis_text):
    if value is None or value == {}:
        return None, ''
    if not isinstance(value, dict):
        raise ValueError('Analysis must be an object.')
    if not isinstance(analysis_text, str) or not analysis_text.strip():
        raise ValueError('Analysis source text is required.')
    analysis_text = analysis_text.strip()
    if len(analysis_text) > settings.LLM_MAX_INPUT_CHARS:
        raise ValueError('Analysis source text exceeds the allowed length.')
    try:
        serialized = json.dumps(value, separators=(',', ':'))
    except (TypeError, ValueError) as exc:
        raise ValueError('Analysis could not be serialized.') from exc
    if len(serialized.encode('utf-8')) > MAX_ANALYSIS_BYTES:
        raise ValueError('Analysis payload is too large.')
    return value, analysis_text


def sanitize_session_state(value):
    if not isinstance(value, dict):
        raise ValueError('Chat state must be an object.')
    messages = sanitize_messages(value.get('messages', []))
    name = sanitize_chat_name(value.get('name'))
    analysis, analysis_text = sanitize_analysis(
        value.get('analysis'),
        value.get('analysisText', ''),
    )
    if messages and not name:
        name = default_chat_name(messages)
    return {
        'name': name,
        'messages': messages,
        'analysis': analysis,
        'analysisText': analysis_text,
    }


def save_session_state(session_id, state):
    session_uuid = _session_uuid(session_id)
    cleaned = sanitize_session_state(state)
    if not cleaned['messages']:
        try:
            get_redis_client().delete(_key(session_uuid))
        except redis.RedisError as exc:
            raise ReviewSessionError('Temporary storage is unavailable.') from exc
        return {
            'name': '',
            'messages': [],
            'analysis': None,
            'analysisText': '',
        }

    payload = json.dumps(cleaned, separators=(',', ':'))
    try:
        get_redis_client().set(
            _key(session_uuid),
            payload,
            ex=settings.REVIEW_SESSION_TTL_SECONDS,
        )
    except redis.RedisError as exc:
        raise ReviewSessionError('Temporary storage is unavailable.') from exc
    return cleaned


def load_session_state(session_id):
    session_uuid = _session_uuid(session_id)
    try:
        stored = get_redis_client().get(_key(session_uuid))
    except redis.RedisError as exc:
        raise ReviewSessionError('Temporary storage is unavailable.') from exc
    if stored is None:
        return None
    try:
        parsed = json.loads(stored)
    except json.JSONDecodeError:
        return None

    if isinstance(parsed, list):
        parsed = {'messages': parsed}
    try:
        return sanitize_session_state(parsed)
    except ValueError:
        return None


def delete_session_state(session_id):
    session_uuid = _session_uuid(session_id)
    try:
        get_redis_client().delete(_key(session_uuid))
    except redis.RedisError as exc:
        raise ReviewSessionError('Temporary storage is unavailable.') from exc
