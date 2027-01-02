import 'temporal-polyfill/global'
import '@schedule-x/theme-default/dist/index.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCalendarApp, ScheduleXCalendar } from '@schedule-x/react'
import {
  createViewDay,
  createViewMonthGrid,
  createViewWeek,
} from '@schedule-x/calendar'
import { createEventsServicePlugin } from '@schedule-x/events-service'
import { createCurrentTimePlugin } from '@schedule-x/current-time'
import { localTimeZone, SCHEDULE_CALENDARS, toScheduleEvent } from './datetime'

const DAY_START_MINUTES = 6 * 60
const DAY_END_MINUTES = 23 * 60
const DAY_SPAN_MINUTES = DAY_END_MINUTES - DAY_START_MINUTES
const SNAP_MINUTES = 30
const DRAG_THRESHOLD_PX = 5
const PREVIEW_CLASS = 'is-range-selected'

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function snapMinutes(minutes) {
  const snapped = Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES
  return clamp(snapped, DAY_START_MINUTES, DAY_END_MINUTES)
}

function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

function minutesFromPointer(dayElement, clientY) {
  const rect = dayElement.getBoundingClientRect()
  if (!rect.height) return DAY_START_MINUTES
  const ratio = clamp((clientY - rect.top) / rect.height, 0, 1)
  return snapMinutes(DAY_START_MINUTES + ratio * DAY_SPAN_MINUTES)
}

function snapTemporalDateTime(dateTime) {
  const original = dateTime.hour * 60 + dateTime.minute
  const snapped = snapMinutes(original)
  return dateTime
    .add({ minutes: snapped - original })
    .with({ second: 0, millisecond: 0, microsecond: 0, nanosecond: 0 })
}

function clearPreview(root) {
  if (!root) return
  root.querySelectorAll(`.${PREVIEW_CLASS}`).forEach((element) => {
    element.classList.remove(PREVIEW_CLASS)
    element.style.removeProperty('--drag-top')
    element.style.removeProperty('--drag-height')
  })
}

function setPreview(root, drag) {
  clearPreview(root)
  if (!root || !drag) return

  if (drag.mode === 'dateGrid' || drag.mode === 'month') {
    const [start, end] = [drag.anchor, drag.current].sort()
    const selector =
      drag.mode === 'dateGrid'
        ? '.sx__date-grid-day[data-date-grid-date]'
        : '.sx__month-grid-day[data-date]'
    const attribute = drag.mode === 'dateGrid' ? 'data-date-grid-date' : 'data-date'
    root.querySelectorAll(selector).forEach((element) => {
      const key = element.getAttribute(attribute)
      if (key && key >= start && key <= end) element.classList.add(PREVIEW_CLASS)
    })
    return
  }

  const anchorPoint = `${drag.anchor.dateKey}T${formatMinutes(drag.anchor.minutes)}`
  const currentPoint = `${drag.current.dateKey}T${formatMinutes(drag.current.minutes)}`
  const [startPoint, endPoint] =
    anchorPoint <= currentPoint ? [anchorPoint, currentPoint] : [currentPoint, anchorPoint]
  const [startDate, startTime] = startPoint.split('T')
  const [endDate, endTime] = endPoint.split('T')
  const startMinutes = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3, 5))
  const endMinutes = Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3, 5))
  if (endPoint === startPoint) return

  root.querySelectorAll('.sx__time-grid-day[data-time-grid-date]').forEach((element) => {
    const key = element.getAttribute('data-time-grid-date')
    if (!key || key < startDate || key > endDate) return
    let from = 0
    let to = DAY_SPAN_MINUTES
    if (key === startDate) from = startMinutes - DAY_START_MINUTES
    if (key === endDate) to = endMinutes - DAY_START_MINUTES
    if (to <= from) return
    const top = (from / DAY_SPAN_MINUTES) * 100
    const height = ((to - from) / DAY_SPAN_MINUTES) * 100
    element.classList.add(PREVIEW_CLASS)
    element.style.setProperty('--drag-top', `${top}%`)
    element.style.setProperty('--drag-height', `${height}%`)
  })
}

function buildDragSelection(drag) {
  if (drag.mode === 'dateGrid') {
    const [startDate, endDate] = [drag.anchor, drag.current].sort()
    return { allDay: true, startDate, endDate }
  }
  if (drag.mode === 'month') {
    const [startDate, endDate] = [drag.anchor, drag.current].sort()
    if (startDate === endDate) return null
    return { allDay: true, startDate, endDate }
  }
  const anchorPoint = `${drag.anchor.dateKey}T${formatMinutes(drag.anchor.minutes)}`
  const currentPoint = `${drag.current.dateKey}T${formatMinutes(drag.current.minutes)}`
  const [startPoint, endPoint] =
    anchorPoint <= currentPoint ? [anchorPoint, currentPoint] : [currentPoint, anchorPoint]
  if (startPoint === endPoint) return null
  return {
    allDay: false,
    startLocal: startPoint,
    endLocal: endPoint,
  }
}

function currentlyDark() {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
}

export default function CalendarCanvas({ events, onEventClick, onCreateAt }) {
  const [eventsService] = useState(() => createEventsServicePlugin())
  const [currentTimePlugin] = useState(() => createCurrentTimePlugin())
  const [isDark, setIsDark] = useState(currentlyDark)
  const canvasRef = useRef(null)
  const dragRef = useRef(null)
  const suppressClickUntilRef = useRef(0)
  const handlersRef = useRef({ onEventClick, onCreateAt })
  handlersRef.current = { onEventClick, onCreateAt }

  useEffect(() => {
    const observer = new MutationObserver(() => setIsDark(currentlyDark()))
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    function handleMouseMove(mouseEvent) {
      const drag = dragRef.current
      if (!drag) return
      if (
        !drag.moved &&
        Math.hypot(mouseEvent.clientX - drag.startX, mouseEvent.clientY - drag.startY) >=
          DRAG_THRESHOLD_PX
      ) {
        drag.moved = true
      }
      const pointed = document.elementFromPoint(mouseEvent.clientX, mouseEvent.clientY)
      if (!pointed) return
      if (drag.mode === 'time') {
        const dayElement = pointed.closest('.sx__time-grid-day')
        if (!dayElement) return
        const dateKey = dayElement.getAttribute('data-time-grid-date')
        if (!dateKey) return
        drag.current = {
          dateKey,
          minutes: minutesFromPointer(dayElement, mouseEvent.clientY),
        }
        setPreview(canvasRef.current, drag)
        return
      }
      const selector =
        drag.mode === 'dateGrid' ? '.sx__date-grid-day' : '.sx__month-grid-day'
      const cell = pointed.closest(selector)
      if (!cell) return
      const key = cell.getAttribute(
        drag.mode === 'dateGrid' ? 'data-date-grid-date' : 'data-date',
      )
      if (!key) return
      drag.current = key
      setPreview(canvasRef.current, drag)
    }

    function handleMouseUp() {
      const drag = dragRef.current
      if (!drag) return
      dragRef.current = null
      document.body.classList.remove('is-calendar-dragging')
      clearPreview(canvasRef.current)
      // Date-grid cells have no click callback, so a plain click there creates
      // a single-day all-day item. Month and time-grid clicks stay with Schedule-X.
      const selection =
        drag.mode === 'dateGrid' || drag.moved ? buildDragSelection(drag) : null
      if (selection) {
        suppressClickUntilRef.current = Date.now() + 300
        handlersRef.current.onCreateAt?.(selection)
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
      document.body.classList.remove('is-calendar-dragging')
    }
  }, [])

  const calendar = useCalendarApp({
    views: [createViewMonthGrid(), createViewWeek(), createViewDay()],
    events: [],
    plugins: [eventsService, currentTimePlugin],
    calendars: SCHEDULE_CALENDARS,
    locale: 'en-US',
    firstDayOfWeek: 1,
    timezone: localTimeZone(),
    isResponsive: true,
    isDark,
    weekOptions: {
      gridHeight: 1100,
      gridStep: 30,
      eventWidth: 96,
      timeAxisFormatOptions: { hour: '2-digit', minute: '2-digit' },
    },
    monthGridOptions: {
      nEventsPerDay: 4,
    },
    dayBoundaries: {
      start: '06:00',
      end: '23:00',
    },
    callbacks: {
      onEventClick(scheduleEvent) {
        handlersRef.current.onEventClick?.(scheduleEvent.id)
      },
      onClickDateTime(dateTime) {
        if (Date.now() < suppressClickUntilRef.current) return
        const snapped = snapTemporalDateTime(dateTime)
        const startLocal = snapped.toPlainDateTime().toString().slice(0, 16)
        const end = snapped.add({ hours: 1 })
        handlersRef.current.onCreateAt?.({
          allDay: false,
          startLocal,
          endLocal: end.toPlainDateTime().toString().slice(0, 16),
        })
      },
      onClickDate(plainDate) {
        if (Date.now() < suppressClickUntilRef.current) return
        const date = plainDate.toString()
        handlersRef.current.onCreateAt?.({
          allDay: false,
          startLocal: `${date}T09:00`,
          endLocal: `${date}T10:00`,
        })
      },
    },
  })

  function handleCanvasMouseDown(mouseEvent) {
    if (mouseEvent.button !== 0) return
    const target = mouseEvent.target
    if (!(target instanceof Element)) return
    if (
      target.closest(
        '.sx__calendar-header, .sx__event, .sx__month-grid-event, .sx__time-grid-event, .sx__date-grid-event, .sx__date-grid-event-resize-handle, .sx__month-grid-day__events-more',
      )
    ) {
      return
    }

    let drag = null
    const dateGridDay = target.closest('.sx__date-grid-day')
    if (dateGridDay) {
      const key = dateGridDay.getAttribute('data-date-grid-date')
      if (key) drag = { mode: 'dateGrid', anchor: key, current: key }
    } else {
      const timeDay = target.closest('.sx__time-grid-day')
      if (timeDay) {
        const dateKey = timeDay.getAttribute('data-time-grid-date')
        if (dateKey) {
          const minutes = minutesFromPointer(timeDay, mouseEvent.clientY)
          drag = {
            mode: 'time',
            anchor: { dateKey, minutes },
            current: { dateKey, minutes },
          }
        }
      } else {
        const monthDay = target.closest('.sx__month-grid-day')
        if (
          monthDay &&
          !target.closest('.sx__month-grid-day__header, .sx__month-grid-day__events')
        ) {
          const key = monthDay.getAttribute('data-date')
          if (key) drag = { mode: 'month', anchor: key, current: key }
        }
      }
    }
    if (!drag) return

    mouseEvent.preventDefault()
    drag.moved = false
    drag.startX = mouseEvent.clientX
    drag.startY = mouseEvent.clientY
    dragRef.current = drag
    document.body.classList.add('is-calendar-dragging')
    setPreview(canvasRef.current, drag)
  }

  const scheduleEvents = useMemo(() => events.map(toScheduleEvent), [events])

  useEffect(() => {
    if (!calendar) return
    calendar.setTheme(isDark ? 'dark' : 'light')
  }, [calendar, isDark])

  useEffect(() => {
    eventsService.set(scheduleEvents)
  }, [scheduleEvents, eventsService])

  return (
    <div
      ref={canvasRef}
      className="calendar-canvas"
      onMouseDown={handleCanvasMouseDown}
    >
      <ScheduleXCalendar calendarApp={calendar} />
    </div>
  )
}
