import { ApiError, apiFetch } from './apiClient'

// Cache in-flight/completed analyses per exact request text. This prevents a
// duplicate paid model call when React 18 StrictMode mounts effects twice.
const analysisCache = new Map()
const ANALYSIS_TIMEOUT_MS = 300000
const POLL_INTERVAL_MS = 1500

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

async function requestAnalysis(text, { captchaToken } = {}) {
  const startedAt = Date.now()
  let submitted
  try {
    submitted = await apiFetch('/api/analyze/', {
      method: 'POST',
      body: captchaToken ? { text, captcha_token: captchaToken } : { text },
    })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('The analysis service could not complete this request. Please try again.')
  }

  if (!submitted?.task_id) {
    throw new ApiError('The analysis queue returned an unexpected response.')
  }

  while (Date.now() - startedAt < ANALYSIS_TIMEOUT_MS) {
    await sleep(POLL_INTERVAL_MS)
    let status
    try {
      status = await apiFetch(`/api/analyze/${encodeURIComponent(submitted.task_id)}/`)
    } catch (error) {
      if (error instanceof ApiError && error.status === 502) throw error
      if (error instanceof ApiError && error.status === 503) throw error
      throw error
    }

    if (status?.status === 'completed' && status.analysis) return status.analysis
    if (status?.status === 'failed') {
      throw new ApiError(
        status.error || 'The analysis service could not complete this request. Please try again.',
      )
    }
  }
  throw new ApiError('The analysis is taking longer than expected. Please try again.')
}

export function analyzeClientRequest(text, options = {}) {
  const cleanedText = text.trim()
  if (!cleanedText) {
    return Promise.reject(new Error('Paste the client request before continuing.'))
  }

  if (!analysisCache.has(cleanedText)) {
    const promise = requestAnalysis(cleanedText, options).catch((error) => {
      // Failed requests are evicted so the Retry button performs a fresh call.
      analysisCache.delete(cleanedText)
      throw error
    })
    analysisCache.set(cleanedText, promise)
  }

  return analysisCache.get(cleanedText)
}

// ---------------------------------------------------------------------------
// Temporary review sessions (Redis, TTL-based)
// ---------------------------------------------------------------------------

export function createReviewSessionId() {
  return (
    globalThis.crypto?.randomUUID?.() ||
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
      const random = (Math.random() * 16) | 0
      const value = char === 'x' ? random : (random & 0x3) | 0x8
      return value.toString(16)
    })
  )
}

export async function saveReviewSession(sessionId, state) {
  return apiFetch(`/api/review-sessions/${encodeURIComponent(sessionId)}/`, {
    method: 'PUT',
    body: {
      name: state?.name ?? '',
      messages: Array.isArray(state?.messages) ? state.messages : [],
      analysis: state?.analysis ?? null,
      analysisText: state?.analysisText ?? '',
    },
  })
}

export async function loadReviewSession(sessionId) {
  try {
    const payload = await apiFetch(`/api/review-sessions/${encodeURIComponent(sessionId)}/`)
    const messages = Array.isArray(payload?.messages) ? payload.messages : []
    const hasAnalysis =
      payload?.analysis &&
      typeof payload.analysis === 'object' &&
      !Array.isArray(payload.analysis) &&
      Object.keys(payload.analysis).length > 0
    return {
      name: typeof payload?.name === 'string' ? payload.name : '',
      messages,
      analysis: hasAnalysis ? payload.analysis : null,
      analysisText: typeof payload?.analysisText === 'string' ? payload.analysisText : '',
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export async function deleteReviewSession(sessionId) {
  try {
    await apiFetch(`/api/review-sessions/${encodeURIComponent(sessionId)}/`, {
      method: 'DELETE',
    })
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return
    throw error
  }
}

// ---------------------------------------------------------------------------
// Shareable final approval links (public token, snapshot + submitted response)
// ---------------------------------------------------------------------------

export async function createClientReviewLink({
  sessionId,
  projectName,
  analysis,
  revise = false,
  notifyOnResponse,
  captchaToken,
}) {
  const payload = await apiFetch('/api/client-reviews/', {
    method: 'POST',
    body: {
      sessionId,
      projectName,
      analysis,
      revise,
      ...(typeof notifyOnResponse === 'boolean' ? { notifyOnResponse } : {}),
      ...(captchaToken ? { captcha_token: captchaToken } : {}),
    },
  })
  return payload.review
}

export async function getClientReviewStatus(sessionId) {
  const payload = await apiFetch(
    `/api/client-reviews/?session_id=${encodeURIComponent(sessionId)}`,
  )
  return payload?.review || null
}

export async function getClientReviewLink(token) {
  const payload = await apiFetch(`/api/client-reviews/${encodeURIComponent(token)}/`, {
    auth: false,
  })
  return payload.review
}

export async function updateClientReviewNotification(token, notifyOnResponse) {
  const payload = await apiFetch(`/api/client-reviews/${encodeURIComponent(token)}/`, {
    method: 'PATCH',
    body: { notifyOnResponse },
  })
  return payload.review
}

export async function cancelClientReviewLink(token) {
  const payload = await apiFetch(
    `/api/client-reviews/${encodeURIComponent(token)}/cancel/`,
    { method: 'POST' },
  )
  return payload.review
}

export async function submitClientReview(token, response) {
  const payload = await apiFetch(
    `/api/client-reviews/${encodeURIComponent(token)}/submit/`,
    {
      method: 'POST',
      body: response,
      auth: false,
    },
  )
  return payload.review
}

// ---------------------------------------------------------------------------
// Permanent named chats (PostgreSQL, scoped to the signed-in account)
// ---------------------------------------------------------------------------

export async function listChats() {
  const payload = await apiFetch('/api/chats/')
  return Array.isArray(payload?.results) ? payload.results : []
}

export async function listTrashedChats() {
  const payload = await apiFetch('/api/chats/trash/')
  return Array.isArray(payload?.results) ? payload.results : []
}

export async function trashChat(sessionId) {
  return apiFetch(`/api/chats/${encodeURIComponent(sessionId)}/`, {
    method: 'DELETE',
  })
}

export async function restoreChat(sessionId) {
  const payload = await apiFetch(`/api/chats/${encodeURIComponent(sessionId)}/restore/`, {
    method: 'POST',
  })
  return payload.chat
}

export async function deleteChatPermanently(sessionId) {
  return apiFetch(`/api/chats/${encodeURIComponent(sessionId)}/?permanent=1`, {
    method: 'DELETE',
  })
}

export async function saveChatToAccount(sessionId, state) {
  const payload = await apiFetch(`/api/chats/${encodeURIComponent(sessionId)}/`, {
    method: 'PUT',
    body: {
      name: state?.name ?? '',
      messages: Array.isArray(state?.messages) ? state.messages : [],
      analysis: state?.analysis ?? null,
      analysisText: state?.analysisText ?? '',
    },
  })
  return payload.chat
}

export async function getChatFromAccount(sessionId) {
  try {
    const payload = await apiFetch(`/api/chats/${encodeURIComponent(sessionId)}/`)
    return payload.chat ?? null
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

// ---------------------------------------------------------------------------
// Permanent saved content (PostgreSQL, scoped to the signed-in account)
// ---------------------------------------------------------------------------

export async function saveRequestToAccount(text) {
  const payload = await apiFetch('/api/saved-requests/', {
    method: 'POST',
    body: { text },
  })
  return payload.result
}

export async function listSavedRequests() {
  const payload = await apiFetch('/api/saved-requests/')
  return Array.isArray(payload?.results) ? payload.results : []
}

export async function saveAnalysisToAccount({ text, messages, analysis }) {
  const payload = await apiFetch('/api/saved-analyses/', {
    method: 'POST',
    body: { text, messages, analysis },
  })
  return payload.result
}

export async function listSavedAnalyses() {
  const payload = await apiFetch('/api/saved-analyses/')
  return Array.isArray(payload?.results) ? payload.results : []
}
