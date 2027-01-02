import { forwardRef, useState } from 'react'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import './datepicker.css'
import {
  ArrowCounterClockwise,
  CalendarBlank,
  MapPin,
  Sparkle,
  SpinnerGap,
  Trash,
  X,
} from '@phosphor-icons/react'
import { api } from './calendarApi'
import {
  EVENT_TYPE_OPTIONS,
  PRIORITY_OPTIONS,
  allDayBounds,
  formatLocalDateKey,
  parseLocalDateKey,
} from './datetime'
import { useCalendarDialog } from './useCalendarDialog'

const PickerInput = forwardRef(function PickerInput(
  { icon: Icon, className = '', ...props },
  ref,
) {
  return (
    <div className="relative">
      <Icon
        size={16}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        ref={ref}
        {...props}
        className={`field pl-10 disabled:bg-paper ${className}`}
      />
    </div>
  )
})

function parseLocalValue(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function initialEventDate(event, kind, fallback) {
  if (event) {
    if (event.allDay) {
      const bounds = allDayBounds(event)
      const key = kind === 'start' ? bounds.startKey : bounds.endKey
      const parsed = parseLocalDateKey(key, kind === 'start' ? 9 : 10)
      if (parsed) return parsed
    } else {
      const parsed = new Date(kind === 'start' ? event.start : event.end)
      if (!Number.isNaN(parsed.getTime())) return parsed
    }
  }
  const fromFallback = parseLocalValue(fallback)
  if (fromFallback) return fromFallback
  const fallbackDate = new Date()
  fallbackDate.setMinutes(0, 0, 0)
  fallbackDate.setHours(fallbackDate.getHours() + (kind === 'start' ? 1 : 2))
  return fallbackDate
}

const PRIORITY_DOT = {
  high: 'bg-missing',
  medium: 'bg-unclear',
  low: 'bg-confirmed',
}

export default function EventDialog({
  mode,
  event = null,
  calendars,
  initialCalendarId = '',
  initialStart = '',
  initialEnd = '',
  initialAllDay = false,
  canEdit = true,
  onClose,
  onSaved,
  onDeleted,
}) {
  const editableCalendars = calendars.filter((calendar) =>
    ['owner', 'editor'].includes(calendar.role),
  )
  const defaultCalendar =
    calendars.find(
      (calendar) =>
        calendar.id === initialCalendarId && ['owner', 'editor'].includes(calendar.role),
    ) ||
    calendars.find((calendar) => calendar.id === event?.calendar) ||
    editableCalendars[0]

  const [title, setTitle] = useState(event?.title || '')
  const [calendarId, setCalendarId] = useState(defaultCalendar?.id || '')
  const [allDay, setAllDay] = useState(
    event ? Boolean(event.allDay) : Boolean(initialAllDay),
  )
  const [startDate, setStartDate] = useState(() =>
    initialEventDate(event, 'start', initialStart),
  )
  const [endDate, setEndDate] = useState(() =>
    initialEventDate(event, 'end', initialEnd),
  )
  const [eventType, setEventType] = useState(event?.eventType || 'meeting')
  const [priority, setPriority] = useState(event?.priority || 'medium')
  const [location, setLocation] = useState(event?.location || '')
  const [description, setDescription] = useState(event?.description || '')
  const [previousDescription, setPreviousDescription] = useState('')
  const [enhancing, setEnhancing] = useState(false)
  const [enhanceError, setEnhanceError] = useState('')
  const [enhanceNotice, setEnhanceNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const readOnly = !canEdit
  useCalendarDialog(onClose)

  function handleStartChange(nextDate) {
    if (!nextDate) return
    setStartDate(nextDate)
    if (allDay) {
      if (formatLocalDateKey(endDate) < formatLocalDateKey(nextDate)) {
        const adjusted = new Date(nextDate)
        adjusted.setHours(endDate.getHours(), endDate.getMinutes(), 0, 0)
        setEndDate(adjusted)
      }
    } else if (endDate <= nextDate) {
      setEndDate(new Date(nextDate.getTime() + 60 * 60 * 1000))
    }
  }

  function handleEndChange(nextDate) {
    if (!nextDate) return
    setEndDate(nextDate)
  }

  function handleToggleAllDay() {
    if (readOnly) return
    const next = !allDay
    setAllDay(next)
    setError('')
    if (next) {
      if (formatLocalDateKey(endDate) < formatLocalDateKey(startDate)) {
        const adjusted = new Date(startDate)
        adjusted.setHours(endDate.getHours(), endDate.getMinutes(), 0, 0)
        setEndDate(adjusted)
      }
    } else if (endDate <= startDate) {
      setEndDate(new Date(startDate.getTime() + 60 * 60 * 1000))
    }
  }

  async function handleEnhanceNotes() {
    if (readOnly || enhancing) return
    const trimmed = description.trim()
    if (!trimmed) {
      setEnhanceError('Add notes before enhancing.')
      setEnhanceNotice('')
      return
    }
    setEnhancing(true)
    setEnhanceError('')
    setEnhanceNotice('')
    try {
      const payload = await api.enhanceNotes(trimmed)
      const nextNotes = (payload?.notes || '').trim()
      if (!nextNotes) {
        throw new Error('The notes enhancement returned an empty result.')
      }
      setPreviousDescription(description)
      setDescription(nextNotes)
      setEnhanceNotice(
        'Enhanced in clear, pointwise ASD-STE100 style. Check that every fact is still correct before you save.',
      )
    } catch (requestError) {
      setEnhanceError(
        requestError?.message || 'Could not enhance the notes. Please try again.',
      )
    } finally {
      setEnhancing(false)
    }
  }

  function handleUndoEnhance() {
    if (!previousDescription && !description) return
    setDescription(previousDescription)
    setPreviousDescription('')
    setEnhanceNotice('')
    setEnhanceError('')
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault()
    if (readOnly || busy) return
    setError('')
    if (!title.trim()) {
      setError('Give this event a title.')
      return
    }
    if (!calendarId) {
      setError('Choose a calendar for this event.')
      return
    }
    if (!(startDate instanceof Date) || Number.isNaN(startDate.getTime())) {
      setError(allDay ? 'Choose a valid start date.' : 'Choose a valid start date and time.')
      return
    }
    if (!(endDate instanceof Date) || Number.isNaN(endDate.getTime())) {
      setError(allDay ? 'Choose a valid end date.' : 'Choose a valid end date and time.')
      return
    }
    if (allDay) {
      const startKey = formatLocalDateKey(startDate)
      const endKey = formatLocalDateKey(endDate)
      if (!startKey || !endKey) {
        setError('Choose valid start and end dates.')
        return
      }
      if (endKey < startKey) {
        setError('End date must be on or after the start date.')
        return
      }
    } else if (endDate <= startDate) {
      setError('End time must be after the start time.')
      return
    }

    setBusy(true)
    try {
      const payload = {
        title: title.trim(),
        calendar: calendarId,
        location: location.trim(),
        description: description.trim(),
        eventType,
        priority,
        allDay,
      }
      if (allDay) {
        payload.start = formatLocalDateKey(startDate)
        payload.end = formatLocalDateKey(endDate)
      } else {
        payload.start = startDate.toISOString()
        payload.end = endDate.toISOString()
      }
      if (mode === 'edit') {
        await api.updateEvent(event.id, payload)
      } else {
        await api.createEvent(payload)
      }
      await onSaved()
    } catch (requestError) {
      setError(requestError?.message || 'Could not save this event.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (readOnly || busy) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setBusy(true)
    setError('')
    try {
      await api.deleteEvent(event.id)
      await onDeleted()
    } catch (requestError) {
      setError(requestError?.message || 'Could not delete this event.')
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  const dateFormat = allDay ? 'EEE, MMM d, yyyy' : 'EEE, MMM d, yyyy h:mm aa'

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-dialog-title"
        className="my-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(16,38,61,0.55)]"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-6 py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal">
              {mode === 'edit' ? (readOnly ? 'Event details' : 'Edit event') : 'New event'}
            </p>
            <h2
              id="event-dialog-title"
              className="mt-1 font-display text-2xl font-semibold tracking-tight text-strong"
            >
              {event?.title || 'Plan a session'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event dialog"
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-strong/20 hover:text-strong"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {readOnly && (
              <p className="rounded-xl border border-line bg-paper px-3.5 py-3 text-xs font-semibold leading-5 text-muted">
                You have view-only access to this calendar.
              </p>
            )}

            <label className="block">
              <span className="text-xs font-bold text-strong">Title</span>
              <input
                type="text"
                required
                autoFocus={!readOnly}
                value={title}
                onChange={(changeEvent) => setTitle(changeEvent.target.value)}
                readOnly={readOnly}
                placeholder="Client review call"
                className="field mt-1.5 disabled:bg-paper"
                disabled={readOnly}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="block">
                <label htmlFor="event-calendar" className="text-xs font-bold text-strong">
                  Calendar
                </label>
                <div className="relative mt-1.5">
                  <CalendarBlank
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  {mode === 'edit' &&
                  !editableCalendars.some((calendar) => calendar.id === event?.calendar) ? (
                    <input
                      id="event-calendar"
                      type="text"
                      value={
                        calendars.find((calendar) => calendar.id === event?.calendar)?.name ||
                        'Calendar'
                      }
                      readOnly
                      disabled
                      className="field pl-10"
                    />
                  ) : (
                    <select
                      id="event-calendar"
                      value={calendarId}
                      onChange={(changeEvent) => setCalendarId(changeEvent.target.value)}
                      disabled={readOnly}
                      className="field appearance-none pl-10"
                    >
                      {editableCalendars.map((calendar) => (
                        <option key={calendar.id} value={calendar.id}>
                          {calendar.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-strong">Event type</span>
                <select
                  value={eventType}
                  onChange={(changeEvent) => setEventType(changeEvent.target.value)}
                  disabled={readOnly}
                  className="field mt-1.5 appearance-none"
                >
                  {EVENT_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <span className="text-xs font-bold text-strong">Priority</span>
              <div
                className="mt-1.5 grid grid-cols-3 gap-2"
                role="group"
                aria-label="Priority"
              >
                {PRIORITY_OPTIONS.map((option) => {
                  const active = priority === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      disabled={readOnly}
                      onClick={() => setPriority(option.value)}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed ${
                        active
                          ? 'border-teal/40 bg-teal-tint text-strong shadow-[inset_0_0_0_1px_rgba(31,122,140,0.18)]'
                          : 'border-line bg-surface text-muted hover:border-strong/20 hover:text-strong'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${PRIORITY_DOT[option.value]}`}
                      />
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper/70 px-3.5 py-3">
              <div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allDay}
                  onClick={handleToggleAllDay}
                  disabled={readOnly}
                  className="inline-flex items-center gap-2.5 text-xs font-bold text-strong disabled:cursor-not-allowed"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                      allDay ? 'border-teal bg-teal' : 'border-line bg-surface'
                    }`}
                  >
                    <span
                      className={`absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-all ${
                        allDay ? 'left-[18px]' : 'left-[3px]'
                      }`}
                    />
                  </span>
                  All-day event
                </button>
                <p className="mt-1 text-[11px] font-medium text-muted">
                  {allDay
                    ? 'Uses whole days. The end date is inclusive.'
                    : 'Set a start and end date with a time.'}
                </p>
              </div>
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted">
                {allDay ? 'All-day row' : 'Time grid'}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="calendar-datepicker-field block">
                <label htmlFor="event-start-picker" className="text-xs font-bold text-strong">
                  {allDay ? 'Start date' : 'Starts'}
                </label>
                <div className="mt-1.5">
                  <DatePicker
                    id="event-start-picker"
                    selected={startDate}
                    onChange={handleStartChange}
                    showTimeSelect={!allDay}
                    timeIntervals={15}
                    timeCaption="Time"
                    timeFormat="h:mm aa"
                    dateFormat={dateFormat}
                    calendarStartDay={1}
                    placeholderText={allDay ? 'Choose start date' : 'Choose start date and time'}
                    calendarClassName="briefready-datepicker"
                    popperClassName="briefready-datepicker-popper"
                    portalId="briefready-calendar-datepicker"
                    showPopperArrow={false}
                    required
                    disabled={readOnly}
                    autoComplete="off"
                    customInput={<PickerInput icon={CalendarBlank} />}
                  />
                </div>
              </div>

              <div className="calendar-datepicker-field block">
                <label htmlFor="event-end-picker" className="text-xs font-bold text-strong">
                  {allDay ? 'End date' : 'Ends'}
                </label>
                <div className="mt-1.5">
                  <DatePicker
                    id="event-end-picker"
                    selected={endDate}
                    onChange={handleEndChange}
                    showTimeSelect={!allDay}
                    timeIntervals={15}
                    timeCaption="Time"
                    timeFormat="h:mm aa"
                    dateFormat={dateFormat}
                    calendarStartDay={1}
                    placeholderText={allDay ? 'Choose end date' : 'Choose end date and time'}
                    calendarClassName="briefready-datepicker"
                    popperClassName="briefready-datepicker-popper"
                    portalId="briefready-calendar-datepicker"
                    showPopperArrow={false}
                    required
                    disabled={readOnly}
                    autoComplete="off"
                    customInput={<PickerInput icon={CalendarBlank} />}
                  />
                </div>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-bold text-strong">Location / Platform</span>
              <div className="relative mt-1.5">
                <MapPin
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="text"
                  value={location}
                  onChange={(changeEvent) => setLocation(changeEvent.target.value)}
                  disabled={readOnly}
                  placeholder="Zoom, Google Meet, or studio room"
                  maxLength={200}
                  className="field pl-10"
                />
              </div>
            </label>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="event-notes" className="text-xs font-bold text-strong">
                  Notes
                </label>
                {!readOnly && (
                  <div className="flex items-center gap-2">
                    {previousDescription && (
                      <button
                        type="button"
                        onClick={handleUndoEnhance}
                        disabled={enhancing}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-muted transition hover:text-strong disabled:opacity-50"
                      >
                        <ArrowCounterClockwise size={12} weight="bold" />
                        Undo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleEnhanceNotes}
                      disabled={enhancing}
                      className="inline-flex items-center gap-1.5 rounded-full border border-teal/30 bg-teal-tint px-3 py-1.5 text-[11px] font-bold text-teal transition hover:border-teal/60 disabled:opacity-60"
                    >
                      {enhancing ? (
                        <SpinnerGap size={13} weight="bold" className="animate-spin" />
                      ) : (
                        <Sparkle size={13} weight="fill" />
                      )}
                      {enhancing ? 'Enhancing…' : 'Enhance notes'}
                    </button>
                  </div>
                )}
              </div>
              <textarea
                id="event-notes"
                rows={5}
                value={description}
                onChange={(changeEvent) => setDescription(changeEvent.target.value)}
                disabled={readOnly}
                placeholder="Agenda, prep links, or reminders for the team."
                className="field mt-1.5 resize-y"
              />
              <p className="mt-1.5 text-[11px] leading-4 text-muted">
                Enhance notes rewrites only the facts you typed as clear, pointwise ASD-STE100
                style notes. It does not add or guess details.
              </p>
              {enhanceError && (
                <p
                  role="alert"
                  className="mt-2 rounded-xl border border-missing/20 bg-missing-bg px-3 py-2 text-[11px] font-semibold leading-4 text-missing"
                >
                  {enhanceError}
                </p>
              )}
              {enhanceNotice && (
                <p
                  role="status"
                  className="mt-2 rounded-xl border border-confirmed/20 bg-confirmed-bg px-3 py-2 text-[11px] font-semibold leading-4 text-confirmed"
                >
                  {enhanceNotice}
                </p>
              )}
            </div>

            {event?.calendarName && mode === 'edit' && (
              <p className="text-[11px] font-medium text-muted">
                In {event.calendarName} ·{' '}
                {event.calendarRole === 'owner'
                  ? 'Owner'
                  : event.calendarRole === 'editor'
                    ? 'Editor'
                    : 'Viewer'}
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-3 text-xs font-semibold leading-5 text-missing"
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-paper/60 px-6 py-4">
            {mode === 'edit' && !readOnly ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={busy}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                  confirmDelete
                    ? 'border-missing/30 bg-missing-bg text-missing'
                    : 'border-line bg-surface text-muted hover:border-missing/30 hover:text-missing'
                }`}
              >
                <Trash size={15} weight="bold" />
                {confirmDelete ? 'Confirm delete' : 'Delete'}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-bold text-muted transition hover:text-strong"
              >
                {readOnly ? 'Close' : 'Cancel'}
              </button>
              {!readOnly && (
                <button
                  type="submit"
                  disabled={busy || enhancing}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:opacity-60"
                >
                  {busy ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Create event'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
