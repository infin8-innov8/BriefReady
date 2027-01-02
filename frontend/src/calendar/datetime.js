export const COLOR_OPTIONS = [
  { value: 'teal', label: 'Teal', hex: '#0f766e', soft: '#ccfbf1' },
  { value: 'amber', label: 'Amber', hex: '#b45309', soft: '#fef3c7' },
  { value: 'violet', label: 'Violet', hex: '#6d28d9', soft: '#ede9fe' },
  { value: 'rose', label: 'Rose', hex: '#be123c', soft: '#ffe4e6' },
  { value: 'blue', label: 'Blue', hex: '#1d4ed8', soft: '#dbeafe' },
  { value: 'slate', label: 'Slate', hex: '#475569', soft: '#e2e8f0' },
]

export function colorMeta(key) {
  return COLOR_OPTIONS.find((option) => option.value === key) || COLOR_OPTIONS[0]
}

export const SCHEDULE_CALENDARS = Object.fromEntries(
  COLOR_OPTIONS.map((option) => [
    option.value,
    {
      colorName: option.value,
      lightColors: {
        main: option.hex,
        container: option.soft,
        onContainer: option.hex,
      },
      darkColors: {
        main: option.soft,
        container: option.hex,
        onContainer: '#ffffff',
      },
    },
  ]),
)

export const EVENT_TYPE_OPTIONS = [
  { value: 'meeting', label: 'Meeting' },
  { value: 'review', label: 'Review' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'focus', label: 'Focus block' },
  { value: 'followup', label: 'Follow-up' },
  { value: 'other', label: 'Other' },
]

export const PRIORITY_OPTIONS = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

export function localTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function toZoned(iso) {
  return Temporal.Instant.from(iso).toZonedDateTimeISO(localTimeZone())
}

export function toPlainDate(value) {
  if (value && typeof value.toString === 'function') {
    const text = value.toString()
    return Temporal.PlainDate.from(text.slice(0, 10))
  }
  return Temporal.PlainDate.from(value)
}

function localDateKey(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatLocalDateKey(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
  return localDateKey(date)
}

export function parseLocalDateKey(value, hours = 9, minutes = 0) {
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  const date = new Date(year, month - 1, day, hours, minutes, 0, 0)
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

export function allDayBounds(event) {
  let startKey = event.startDate || ''
  let endKey = event.endDate || ''
  if (!startKey && event.start) {
    const start = new Date(event.start)
    if (!Number.isNaN(start.getTime())) startKey = start.toISOString().slice(0, 10)
  }
  if (!endKey && event.end) {
    const end = new Date(event.end)
    if (!Number.isNaN(end.getTime())) {
      end.setUTCDate(end.getUTCDate() - 1)
      endKey = end.toISOString().slice(0, 10)
    }
  }
  if (!endKey || (startKey && endKey < startKey)) endKey = startKey
  return { startKey, endKey }
}

export function toScheduleEvent(event) {
  const allDay = Boolean(event.allDay)
  const classes = []
  if (allDay) classes.push('is-all-day-event')
  classes.push(`priority-${event.priority || 'medium'}`)
  classes.push(`type-${event.eventType || 'meeting'}`)
  const base = {
    id: event.id,
    title: event.title,
    calendarId: event.calendarColor || 'teal',
    location: event.location || '',
    description: event.description || '',
    _options: { additionalClasses: classes },
    extendedProps: {
      calendarId: event.calendar,
      calendarName: event.calendarName,
      calendarRole: event.calendarRole,
      location: event.location,
      description: event.description,
      eventType: event.eventType,
      priority: event.priority,
      allDay,
    },
  }
  if (allDay) {
    const { startKey, endKey } = allDayBounds(event)
    return {
      ...base,
      start: Temporal.PlainDate.from(startKey || localDateKey(new Date())),
      end: Temporal.PlainDate.from(endKey || startKey || localDateKey(new Date())),
    }
  }
  return {
    ...base,
    start: toZoned(event.start),
    end: toZoned(event.end),
  }
}

export function formatLocalDateTime(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
  const pad = (value) => String(value).padStart(2, '0')
  return `${localDateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function toLocalInput(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return formatLocalDateTime(date)
}

export function localInputToIso(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString()
}

export function formatDateTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}
