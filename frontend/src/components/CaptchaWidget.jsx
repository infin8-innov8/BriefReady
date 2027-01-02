import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useCaptchaConfig } from '../captcha'

function currentTheme() {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

const CaptchaWidget = forwardRef(function CaptchaWidget(
  { action, onTokenChange, resetKey = 0, className = '' },
  ref,
) {
  const widgetRef = useRef(null)
  const onTokenChangeRef = useRef(onTokenChange)
  const { config, error: configError } = useCaptchaConfig()
  const [widgetError, setWidgetError] = useState('')
  const [ready, setReady] = useState(false)
  const [theme, setTheme] = useState(currentTheme)

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange
  }, [onTokenChange])

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const root = document.documentElement
    const syncTheme = () => setTheme(currentTheme())
    syncTheme()
    const observer = new MutationObserver(syncTheme)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!config?.enabled) return undefined
    const element = widgetRef.current
    if (!element) return undefined

    let active = true
    const handleSolve = (event) => {
      setWidgetError('')
      const token = typeof event.detail?.token === 'string' ? event.detail.token : ''
      onTokenChangeRef.current?.(token)
    }
    const handleError = (event) => {
      const message = typeof event.detail?.message === 'string' ? event.detail.message : ''
      setWidgetError(
        message
          ? `Security check could not complete: ${message}`
          : 'Security check could not complete. Please try again.',
      )
      onTokenChangeRef.current?.('')
    }
    const handleReset = () => {
      onTokenChangeRef.current?.('')
    }

    element.addEventListener('solve', handleSolve)
    element.addEventListener('error', handleError)
    element.addEventListener('reset', handleReset)

    import('cap-widget')
      .then(() => {
        if (active) setReady(true)
      })
      .catch(() => {
        if (active) {
          setWidgetError('Could not load the security check. Check your connection and try again.')
        }
      })

    return () => {
      active = false
      element.removeEventListener('solve', handleSolve)
      element.removeEventListener('error', handleError)
      element.removeEventListener('reset', handleReset)
    }
  }, [config?.enabled])

  useEffect(() => {
    if (!ready || resetKey <= 0) return
    widgetRef.current?.reset?.()
    setWidgetError('')
  }, [ready, resetKey])

  useImperativeHandle(ref, () => ({
    solve: () => widgetRef.current?.solve?.(),
    reset: () => widgetRef.current?.reset?.(),
  }))

  if (config?.enabled === false) {
    return null
  }

  if (configError) {
    return (
      <div
        role="alert"
        className={`rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing ${className}`}
      >
        {configError}
      </div>
    )
  }

  if (!config) {
    return (
      <div
        className={`flex min-h-[58px] items-center gap-2.5 rounded-xl border border-line bg-soft px-4 text-xs font-semibold text-muted ${className}`}
        role="status"
      >
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal border-t-transparent" />
        Loading security check…
      </div>
    )
  }

  if (!config.enabled || !config.apiEndpoint) {
    return (
      <div
        role="alert"
        className={`rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing ${className}`}
      >
        The security check is temporarily unavailable. Please try again later.
      </div>
    )
  }

  return (
    <div className={`captcha-widget-wrap ${className}`}>
      <cap-widget
        ref={widgetRef}
        required=""
        data-cap-api-endpoint={config.apiEndpoint}
        data-cap-action={action}
        data-cap-theme={theme}
      />
      {widgetError && (
        <p
          role="alert"
          className="mt-2 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing"
        >
          <span className="min-w-0 break-words">{widgetError}</span>
        </p>
      )}
    </div>
  )
})

export default CaptchaWidget
