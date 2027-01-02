import { useState } from 'react'
import { ArrowRight, CalendarPlus, X } from '@phosphor-icons/react'
import { api } from './calendarApi'
import { COLOR_OPTIONS } from './datetime'
import { useCalendarDialog } from './useCalendarDialog'

export default function CalendarFormDialog({ onClose, onCreated, onSelect }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('teal')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useCalendarDialog(onClose)

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return
    setError('')
    if (!name.trim()) {
      setError('Give your calendar a name.')
      return
    }
    setBusy(true)
    try {
      const payload = await api.createCalendar({
        name: name.trim(),
        description: description.trim(),
        color,
      })
      await onCreated()
      onSelect(payload.calendar.id)
      onClose()
    } catch (requestError) {
      setError(requestError?.message || 'Could not create this calendar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-dialog-title"
        className="my-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(16,38,61,0.55)]"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-6 py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal">
              New workspace calendar
            </p>
            <h2
              id="calendar-dialog-title"
              className="mt-1 font-display text-2xl font-semibold tracking-tight text-strong"
            >
              Create a calendar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new calendar dialog"
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-strong/20 hover:text-strong"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <label className="block">
              <span className="text-xs font-bold text-strong">Calendar name</span>
              <div className="relative mt-1.5">
                <CalendarPlus
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Client delivery"
                  className="field pl-10"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-xs font-bold text-strong">Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What belongs on this calendar?"
                className="field mt-1.5 resize-none"
              />
            </label>

            <div>
              <span className="text-xs font-bold text-strong">Accent color</span>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {COLOR_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setColor(option.value)}
                    aria-label={option.label}
                    aria-pressed={color === option.value}
                    className={`grid h-9 w-9 place-items-center rounded-full border-2 transition ${
                      color === option.value
                        ? 'border-strong scale-110'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ background: option.hex }}
                  >
                    {color === option.value && (
                      <span className="h-2.5 w-2.5 rounded-full bg-white" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-3 text-xs font-semibold leading-5 text-missing"
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-line bg-paper/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-bold text-muted transition hover:text-strong"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:opacity-60"
            >
              {busy ? 'Creating…' : 'Create calendar'}
              {!busy && <ArrowRight size={15} weight="bold" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}