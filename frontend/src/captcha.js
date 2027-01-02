import { useEffect, useState } from 'react'
import { apiFetch } from './apiClient'

let configPromise = null

// The public Cap site endpoint is fetched once per page load. The secret key
// remains on the Django backend and is never exposed to the browser.
export function getCaptchaConfig() {
  if (!configPromise) {
    configPromise = apiFetch('/api/captcha/config/', { auth: false }).catch((error) => {
      configPromise = null
      throw error
    })
  }
  return configPromise
}

export function useCaptchaConfig() {
  const [state, setState] = useState({ config: null, error: '' })

  useEffect(() => {
    let active = true
    getCaptchaConfig()
      .then((config) => {
        if (active) setState({ config, error: '' })
      })
      .catch(() => {
        if (active) {
          setState({
            config: null,
            error: 'Could not load the security check. Check your connection and try again.',
          })
        }
      })
    return () => {
      active = false
    }
  }, [])

  return state
}
