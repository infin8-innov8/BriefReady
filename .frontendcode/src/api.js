// In development the Django API runs on port 8000. In production VITE_API_URL
// should point at the deployed backend; otherwise requests stay same-origin.
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '')
).replace(/\/+$/, '')

// Cache in-flight/completed analyses per exact request text. This prevents a
// duplicate paid model call when React 18 StrictMode mounts effects twice.
const analysisCache = new Map()

async function requestAnalysis(text) {
  // The NVIDIA model can take around a minute with thinking enabled, so allow a
  // generous client-side timeout and surface friendly, actionable errors.
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), 180000)

  try {
    const response = await fetch(`${API_BASE_URL}/api/analyze/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    })

    let payload = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }

    if (!response.ok) {
      throw new Error(
        payload?.error || 'The analysis service could not complete this request. Please try again.',
      )
    }
    if (!payload?.analysis) {
      throw new Error('The analysis service returned an unexpected response.')
    }
    return payload.analysis
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The analysis is taking longer than expected. Please try again.')
    }
    if (error instanceof TypeError) {
      throw new Error(
        'Could not reach the analysis service. Make sure the backend is running and try again.',
      )
    }
    throw error
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export function analyzeClientRequest(text) {
  const cleanedText = text.trim()
  if (!cleanedText) {
    return Promise.reject(new Error('Paste the client request before continuing.'))
  }

  if (!analysisCache.has(cleanedText)) {
    const promise = requestAnalysis(cleanedText).catch((error) => {
      // Failed requests are evicted so the Retry button performs a fresh call.
      analysisCache.delete(cleanedText)
      throw error
    })
    analysisCache.set(cleanedText, promise)
  }

  return analysisCache.get(cleanedText)
}
