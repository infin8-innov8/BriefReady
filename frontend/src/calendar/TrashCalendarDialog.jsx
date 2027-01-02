import { useState } from 'react'
import { SpinnerGap, Trash } from '@phosphor-icons/react'
import { api } from './calendarApi'
import { colorMeta } from './datetime'
import { useCalendarDialog } from './useCalendarDialog'

export default function TrashCalendarDialog({ calendar, onClose, onTrashed }) {
  const [moving, setMoving] = useState(false)
  const [error, setError] = useState('')
  const meta = colorMeta(calendar.color)

  function handleClose() {
    if (!moving) onClose()
  }

  useCalendarDialog(handleClose)

  async function handleTrash() {
    if (moving) return
    setMoving(true)
    setError('')
    try {
      const payload = await api.trashCalendar(calendar.id)
      await onTrashed(payload.calendar || calendar)
    } catch (requestError) {
      setError(requestError?.message || 'Could not move this calendar to trash.')
      setMoving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) handleClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trash-calendar-title"
        className="my-auto w-full max-w-md overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(16,38,61,0.55)]"
      >
        <div className="px-6 pb-5 pt-6">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-missing-bg text-missing">
            <Trash size={21} weight="bold" />
          </span>
          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-missing">
            Move to trash
          </p>
          <h2
            id="trash-calendar-title"
            className="mt-1 font-display text-2xl font-semibold tracking-tight text-strong"
          >
            Move this calendar to trash?
          </h2>
          <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-line bg-paper px-3.5 py-3">
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-xl"
              style={{ background: meta.soft, color: meta.hex }}
            >
              <Trash size={15} weight="bold" />
            </span>
            <p className="min-w-0 truncate text-sm font-bold text-strong">{calendar.name}</p>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            Its events and everyone&apos;s access will be hidden. You can restore it from Trash
            later, or delete it permanently from there.
          </p>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-3 text-xs font-semibold leading-5 text-missing"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line bg-paper/60 px-6 py-4">
          <button
            type="button"
            onClick={handleClose}
            disabled={moving}
            autoFocus
            className="rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-bold text-muted transition hover:text-strong disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleTrash}
            disabled={moving}
            className="inline-flex items-center gap-2 rounded-full bg-missing px-5 py-2.5 text-xs font-bold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            {moving ? (
              <SpinnerGap size={15} weight="bold" className="animate-spin" />
            ) : (
              <Trash size={15} weight="bold" />
            )}
            {moving ? 'Moving…' : 'Move to trash'}
          </button>
        </div>
      </div>
    </div>
  )
}
