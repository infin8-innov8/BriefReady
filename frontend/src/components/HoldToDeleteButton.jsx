import { useEffect, useRef, useState } from 'react'
import { Trash } from '@phosphor-icons/react'

const HOLD_DURATION_MS = 1200

// A destructive action that only fires after the user keeps the button held
// for the full progress bar. Releasing early resets everything.
export default function HoldToDeleteButton({
  onConfirm,
  disabled = false,
  label = 'Hold to delete',
  holdingLabel = 'Keep holding…',
  className = '',
  icon: Icon = Trash,
  tone = 'danger',
  title = 'Press and hold until the bar fills',
}) {
  const [progress, setProgress] = useState(0)
  const [holding, setHolding] = useState(false)
  const rafRef = useRef(null)
  const startRef = useRef(0)
  const holdingRef = useRef(false)
  const cleanupWindowRef = useRef(null)

  function detachWindowListeners() {
    if (cleanupWindowRef.current) {
      cleanupWindowRef.current()
      cleanupWindowRef.current = null
    }
  }

  function cancelHold() {
    detachWindowListeners()
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    holdingRef.current = false
    setHolding(false)
    setProgress(0)
  }

  function tick(now) {
    if (!holdingRef.current) return
    const nextProgress = Math.min(1, (now - startRef.current) / HOLD_DURATION_MS)
    setProgress(nextProgress)
    if (nextProgress >= 1) {
      detachWindowListeners()
      rafRef.current = null
      holdingRef.current = false
      setHolding(false)
      setProgress(0)
      onConfirm?.()
      return
    }
    rafRef.current = window.requestAnimationFrame(tick)
  }

  function beginHold() {
    if (disabled || holdingRef.current) return
    holdingRef.current = true
    setHolding(true)
    setProgress(0)
    startRef.current = performance.now()

    const release = () => cancelHold()
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    cleanupWindowRef.current = () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
    }
    rafRef.current = window.requestAnimationFrame(tick)
  }

  useEffect(() => {
    return () => {
      detachWindowListeners()
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
      holdingRef.current = false
    }
  }, [])

  useEffect(() => {
    if (disabled) cancelHold()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled])

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      title={title}
      onPointerDown={(event) => {
        event.preventDefault()
        event.currentTarget.focus()
        beginHold()
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        if (!event.repeat) beginHold()
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter' || event.key === ' ') cancelHold()
      }}
      onBlur={cancelHold}
      className={`relative inline-flex touch-none select-none items-center justify-center overflow-hidden rounded-full border px-3 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-55 ${
        tone === 'teal'
          ? 'border-teal/30 bg-teal-tint text-teal hover:border-teal/55'
          : tone === 'amber'
            ? 'border-unclear/30 bg-unclear-bg text-unclear hover:border-unclear/55'
            : 'border-missing/30 bg-missing-bg text-missing hover:border-missing/55'
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 ${
          tone === 'teal' ? 'bg-teal/25' : tone === 'amber' ? 'bg-unclear/25' : 'bg-missing/25'
        }`}
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon size={13} weight="bold" />
        {holding ? holdingLabel : label}
      </span>
    </button>
  )
}
