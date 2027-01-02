import { useState } from 'react'
import { ArrowCounterClockwise, SpinnerGap, Trash, X } from '@phosphor-icons/react'
import { api } from './calendarApi'
import { colorMeta } from './datetime'
import HoldToDeleteButton from './HoldToDeleteButton'
import { useCalendarDialog } from './useCalendarDialog'

function trashedLabel(value) {
  if (!value) return 'Trashed'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Trashed'
  return `Trashed ${date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`
}

export default function TrashDialog({
  trashedCalendars,
  onClose,
  onRestored,
  onDeleted,
}) {
  const [error, setError] = useState('')
  const [restoringId, setRestoringId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  useCalendarDialog(() => {
    if (!restoringId && !deletingId) onClose()
  })

  async function handleRestore(calendar) {
    if (restoringId || deletingId) return
    setError('')
    setRestoringId(calendar.id)
    try {
      const payload = await api.restoreCalendar(calendar.id)
      await onRestored(payload.calendar || calendar)
    } catch (requestError) {
      setError(requestError?.message || 'Could not restore this calendar.')
    } finally {
      setRestoringId(null)
    }
  }

  async function handlePermanentDelete(calendar) {
    if (restoringId || deletingId) return
    setError('')
    setDeletingId(calendar.id)
    try {
      await api.deleteCalendar(calendar.id)
      await onDeleted(calendar)
    } catch (requestError) {
      setError(requestError?.message || 'Could not delete this calendar.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget && !restoringId && !deletingId) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trash-dialog-title"
        className="my-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(16,38,61,0.55)]"
      >
        <div className="flex shrink-0 items-start justify-between border-b border-line px-6 py-5">
          <div className="flex items-start gap-3">
            <span className="mt-1 grid h-10 w-10 place-items-center rounded-2xl bg-missing-bg text-missing">
              <Trash size={20} weight="bold" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-missing">
                Calendar trash
              </p>
              <h2
                id="trash-dialog-title"
                className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-strong"
              >
                Trash
              </h2>
              <p className="mt-1 text-xs text-muted">
                Restore a calendar, or hold its delete button to remove it permanently.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(restoringId || deletingId)}
            aria-label="Close trash"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-strong/20 hover:text-strong disabled:opacity-60"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-3 text-xs font-semibold leading-5 text-missing"
            >
              {error}
            </p>
          )}

          {trashedCalendars.length === 0 ? (
            <div className="rounded-2xl border border-line bg-paper/60 px-5 py-10 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-surface text-muted">
                <Trash size={22} weight="bold" />
              </span>
              <p className="mt-3 text-sm font-bold text-strong">Trash is empty</p>
              <p className="mt-1 text-xs text-muted">
                Calendars you move to trash show up here.
              </p>
            </div>
          ) : (
            trashedCalendars.map((calendar) => {
              const meta = colorMeta(calendar.color)
              const restoring = restoringId === calendar.id
              const deleting = deletingId === calendar.id
              return (
                <div
                  key={calendar.id}
                  className="rounded-2xl border border-line bg-paper/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                        style={{ background: meta.soft, color: meta.hex }}
                      >
                        <Trash size={17} weight="bold" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-strong">{calendar.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {trashedLabel(calendar.trashedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestore(calendar)}
                        disabled={Boolean(restoringId || deletingId)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-strong transition hover:border-teal/40 hover:text-teal disabled:opacity-60"
                      >
                        {restoring ? (
                          <SpinnerGap size={14} weight="bold" className="animate-spin" />
                        ) : (
                          <ArrowCounterClockwise size={14} weight="bold" />
                        )}
                        {restoring ? 'Restoring…' : 'Restore'}
                      </button>

                      <HoldToDeleteButton
                        onConfirm={() => handlePermanentDelete(calendar)}
                        disabled={Boolean(restoringId || deletingId)}
                        busyLabel={deleting ? 'Deleting…' : 'Busy…'}
                      />
                    </div>
                  </div>
                </div>
              )
            })
          )}

          <p className="text-[11px] leading-5 text-muted">
            Click and hold <span className="font-bold text-missing">Delete forever</span> for
            1.6 seconds to permanently remove a calendar, its events, and all access. This cannot
            be undone.
          </p>
        </div>
      </div>
    </div>
  )
}
