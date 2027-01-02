import { useEffect, useRef, useState } from 'react'
import { Trash } from '@phosphor-icons/react'

const HOLD_MS = 1600

export default function HoldToDeleteButton({
  onConfirm,
  disabled = false,
  label = 'Delete forever',
  busyLabel = 'Deleting…',
}) {
  const [holding, setHolding] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  function cancelHold() {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setHolding(false)
  }

  function startHold(event) {
    if (disabled) return
    if (event.type === 'pointerdown') {
      if (event.pointerType === 'mouse' && event.button !== 0) return
    } else if (event.type === 'keydown') {
      if (event.repeat || ![' ', 'Enter'].includes(event.key)) return
      event.preventDefault()
    }
    if (timerRef.current) return
    setHolding(true)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setHolding(false)
      onConfirm?.()
    }, HOLD_MS)
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={startHold}
      onKeyUp={cancelHold}
      onBlur={cancelHold}
      onContextMenu={(event) => event.preventDefault()}
      aria-label={disabled ? busyLabel : `Hold to ${label.toLowerCase()}`}
      title={disabled ? busyLabel : `Click and hold for ${HOLD_MS / 1000} seconds to ${label.toLowerCase()}`}
      className="relative inline-flex min-w-[8.75rem] touch-none select-none items-center justify-center gap-1.5 overflow-hidden rounded-full border border-missing bg-missing px-4 py-2 text-xs font-bold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-missing/40 disabled:cursor-wait disabled:opacity-70"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-white/25"
        style={{
          width: holding ? '100%' : '0%',
          transitionProperty: 'width',
          transitionTimingFunction: 'linear',
          transitionDuration: holding ? `${HOLD_MS}ms` : '120ms',
        }}
      />
      <span className="relative inline-flex items-center gap-1.5 whitespace-nowrap">
        <Trash size={14} weight="bold" />
        {disabled ? busyLabel : holding ? 'Keep holding…' : label}
      </span>
    </button>
  )
}
