import { useEffect, useState } from 'react'
import {
  ArrowClockwise,
  ArrowLeft,
  CalendarBlank,
  CalendarDots,
  CalendarPlus,
  Check,
  EnvelopeSimple,
  Plus,
  SignOut,
  SpinnerGap,
  Trash,
  UsersThree,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import ThemeToggle from '../components/ThemeToggle'
import { api } from './calendarApi'
import { colorMeta, toLocalInput } from './datetime'
import CalendarCanvas from './CalendarCanvas'
import CalendarFormDialog from './CalendarFormDialog'
import EventDialog from './EventDialog'
import ShareDialog from './ShareDialog'
import TrashCalendarDialog from './TrashCalendarDialog'
import TrashDialog from './TrashDialog'

function defaultSlot() {
  const start = new Date()
  start.setMinutes(0, 0, 0)
  start.setHours(start.getHours() + 1)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return {
    startLocal: toLocalInput(start.toISOString()),
    endLocal: toLocalInput(end.toISOString()),
  }
}

function displayName(user) {
  return user?.name || user?.email || 'You'
}

function initials(user) {
  const label = displayName(user)
  return label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export default function CalendarWorkspace({ user, onLogout, onBackHome }) {
  const [calendars, setCalendars] = useState([])
  const [trashedCalendars, setTrashedCalendars] = useState([])
  const [selectedId, setSelectedId] = useState('all')
  const [invites, setInvites] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [eventsLoading, setEventsLoading] = useState(false)
  const [eventsError, setEventsError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [actionError, setActionError] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [respondingId, setRespondingId] = useState(null)
  const [eventDialog, setEventDialog] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [trashOpen, setTrashOpen] = useState(false)
  const [createCalendarOpen, setCreateCalendarOpen] = useState(false)
  const [calendarToTrash, setCalendarToTrash] = useState(null)

  async function refreshCalendars() {
    const payload = await api.calendars()
    const next = payload.calendars || []
    setCalendars(next)
    setTrashedCalendars(payload.trashedCalendars || [])
    setSelectedId((current) =>
      current !== 'all' && !next.some((calendar) => calendar.id === current) ? 'all' : current,
    )
    return next
  }

  async function boot() {
    setLoading(true)
    setLoadError('')
    try {
      const [calendarPayload, invitePayload] = await Promise.all([
        api.calendars(),
        api.pendingInvites(),
      ])
      setCalendars(calendarPayload.calendars || [])
      setTrashedCalendars(calendarPayload.trashedCalendars || [])
      setInvites(invitePayload.invitations || [])
    } catch (error) {
      setLoadError(error?.message || 'Could not load your calendars.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    boot()
  }, [])

  useEffect(() => {
    if (loading) return undefined
    let active = true
    async function loadEvents() {
      setEventsLoading(true)
      setEventsError('')
      try {
        const payload = await api.events(selectedId === 'all' ? {} : { calendar: selectedId })
        if (active) setEvents(payload.events || [])
      } catch (error) {
        if (active) {
          setEvents([])
          setEventsError(error?.message || 'Could not load events.')
        }
      } finally {
        if (active) setEventsLoading(false)
      }
    }
    loadEvents()
    return () => {
      active = false
    }
  }, [loading, selectedId, refreshKey])

  const selectedCalendar =
    selectedId === 'all' ? null : calendars.find((calendar) => calendar.id === selectedId) || null
  const editableCalendars = calendars.filter((calendar) =>
    ['owner', 'editor'].includes(calendar.role),
  )
  const canCreate = editableCalendars.length > 0

  function openCreateEvent(prefill = {}) {
    setActionError('')
    const target =
      selectedCalendar && ['owner', 'editor'].includes(selectedCalendar.role)
        ? selectedCalendar
        : editableCalendars[0]
    if (!target) {
      setActionError('You need editor access to a calendar before adding events.')
      return
    }
    const slot = defaultSlot()
    const allDay = Boolean(prefill.allDay)
    setEventDialog({
      mode: 'create',
      event: null,
      calendarId: target.id,
      startLocal:
        prefill.startLocal || (allDay ? `${prefill.startDate}T09:00` : slot.startLocal),
      endLocal: prefill.endLocal || (allDay ? `${prefill.endDate}T10:00` : slot.endLocal),
      allDay,
      canEdit: true,
    })
  }

  function handleEventClick(eventId) {
    const target = events.find((event) => event.id === eventId)
    if (!target) return
    setActionError('')
    setEventDialog({
      mode: 'edit',
      event: target,
      calendarId: target.calendar,
      startLocal: '',
      endLocal: '',
      allDay: Boolean(target.allDay),
      canEdit: ['owner', 'editor'].includes(target.calendarRole),
    })
  }

  async function handleEventSaved() {
    setEventDialog(null)
    setRefreshKey((current) => current + 1)
  }

  async function handleEventDeleted() {
    setEventDialog(null)
    setRefreshKey((current) => current + 1)
  }

  async function handleCalendarChanged() {
    await refreshCalendars()
  }

  async function handleCalendarTrashed(trashedCalendar) {
    setCalendarToTrash(null)
    setShareOpen(false)
    setActionError('')
    if (trashedCalendar?.id) {
      setCalendars((current) =>
        current.filter((calendar) => calendar.id !== trashedCalendar.id),
      )
      setTrashedCalendars((current) => [
        trashedCalendar,
        ...current.filter((calendar) => calendar.id !== trashedCalendar.id),
      ])
      setSelectedId((current) => (current === trashedCalendar.id ? 'all' : current))
    }
    setRefreshKey((current) => current + 1)
    setActionNotice(
      trashedCalendar?.name
        ? `“${trashedCalendar.name}” was moved to trash.`
        : 'Calendar moved to trash.',
    )
    try {
      await refreshCalendars()
    } catch (error) {
      setActionError(
        error?.message || 'Calendar was moved to trash, but the list could not be refreshed.',
      )
    }
  }

  async function handleCalendarRestored(restoredCalendar) {
    setTrashOpen(false)
    setActionError('')
    setActionNotice(
      restoredCalendar?.name
        ? `“${restoredCalendar.name}” was restored.`
        : 'Calendar restored.',
    )
    try {
      await refreshCalendars()
      if (restoredCalendar?.id) setSelectedId(restoredCalendar.id)
      setRefreshKey((current) => current + 1)
    } catch (error) {
      setActionError(
        error?.message || 'Calendar was restored, but the list could not be refreshed.',
      )
    }
  }

  async function handleCalendarDeleted(deletedCalendar) {
    setActionError('')
    if (deletedCalendar?.id) {
      setTrashedCalendars((current) =>
        current.filter((calendar) => calendar.id !== deletedCalendar.id),
      )
    }
    setActionNotice(
      deletedCalendar?.name
        ? `“${deletedCalendar.name}” was permanently deleted.`
        : 'Calendar permanently deleted.',
    )
    try {
      await refreshCalendars()
    } catch (error) {
      setActionError(
        error?.message || 'Calendar was deleted, but the list could not be refreshed.',
      )
    }
  }

  async function handleInviteResponse(invite, action) {
    if (respondingId) return
    setRespondingId(invite.id)
    setActionError('')
    try {
      if (action === 'accept') {
        await api.acceptInvite(invite.inviteToken)
      } else {
        await api.declineInvite(invite.inviteToken)
      }
      setInvites((current) => current.filter((item) => item.id !== invite.id))
      await refreshCalendars()
      if (action === 'accept') {
        setSelectedId(invite.calendarId)
      }
      setRefreshKey((current) => current + 1)
    } catch (error) {
      setActionError(error?.message || 'Could not respond to that invitation.')
    } finally {
      setRespondingId(null)
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-4">
        <div className="flex items-center gap-3 text-sm font-semibold text-muted">
          <SpinnerGap size={19} weight="bold" className="animate-spin text-teal" />
          Opening your workspace…
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-4">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-sm">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-missing-bg text-missing">
            <WarningCircle size={24} weight="bold" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-strong">
            Workspace did not load
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">{loadError}</p>
          <button
            type="button"
            onClick={boot}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-xs font-bold text-white transition hover:bg-primary-hover"
          >
            <ArrowClockwise size={15} weight="bold" /> Try again
          </button>
        </div>
      </div>
    )
  }

  const calendarList = (
    <>
      <button
        type="button"
        onClick={() => setSelectedId('all')}
        className={`flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold transition ${
          selectedId === 'all'
            ? 'bg-surface text-strong shadow-sm'
            : 'text-muted hover:bg-surface/60 hover:text-strong'
        }`}
      >
        <span className="grid h-7 w-7 place-items-center rounded-xl bg-teal-tint text-teal">
          <CalendarDots size={15} weight="bold" />
        </span>
        <span className="min-w-0 flex-1 truncate">All calendars</span>
        <span className="text-[10px] font-bold text-muted">{calendars.length}</span>
      </button>

      {calendars.map((calendar) => {
        const meta = colorMeta(calendar.color)
        const active = selectedId === calendar.id
        return (
          <div
            key={calendar.id}
            className={`flex items-center gap-1 rounded-2xl transition ${
              active
                ? 'bg-surface text-strong shadow-sm'
                : 'text-muted hover:bg-surface/60 hover:text-strong'
            }`}
          >
            <button
              type="button"
              onClick={() => setSelectedId(calendar.id)}
              className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold transition ${
                active ? 'text-strong' : 'text-muted hover:text-strong'
              }`}
            >
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-xl"
                style={{ background: meta.soft, color: meta.hex }}
              >
                <CalendarBlank size={14} weight="bold" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{calendar.name}</span>
                <span className="mt-0.5 block text-[10px] font-semibold capitalize text-muted">
                  {calendar.role}
                </span>
              </span>
            </button>
            {calendar.role === 'owner' && (
              <button
                type="button"
                onClick={() => {
                  setActionNotice('')
                  setCalendarToTrash(calendar)
                }}
                aria-label={`Move ${calendar.name} to trash`}
                title="Move calendar to trash"
                className="mr-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted/70 transition hover:bg-missing-bg hover:text-missing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-missing/40"
              >
                <Trash size={14} weight="bold" />
              </button>
            )}
          </div>
        )
      })}

      <button
        type="button"
        onClick={() => {
          setActionNotice('')
          setTrashOpen(true)
        }}
        aria-label={`Open trash, ${trashedCalendars.length} ${
          trashedCalendars.length === 1 ? 'calendar' : 'calendars'
        }`}
        className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-dashed border-line px-3 py-2.5 text-left text-xs font-bold text-muted transition hover:border-missing/30 hover:bg-missing-bg/50 hover:text-missing"
      >
        <span className="grid h-7 w-7 place-items-center rounded-xl bg-missing-bg text-missing">
          <Trash size={14} weight="bold" />
        </span>
        <span className="min-w-0 flex-1 truncate">Trash</span>
        <span className="text-[10px] font-bold">{trashedCalendars.length}</span>
      </button>
    </>
  )

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col lg:flex-row">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-paper/80 px-4 py-6 lg:flex">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition hover:bg-surface/70"
          >
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary text-white">
              <CalendarDots size={21} weight="fill" />
            </span>
            <span>
              <span className="block font-display text-lg font-semibold leading-none text-strong">
                BriefReady
              </span>
              <span className="mt-1 block text-[9px] font-bold uppercase tracking-[0.18em] text-muted">
                Calendar
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[11px] font-bold text-muted transition hover:bg-surface/70 hover:text-teal"
          >
            <ArrowLeft size={13} weight="bold" />
            Back to BriefReady
          </button>

          <div className="mt-8 flex items-center justify-between px-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
              Calendars
            </p>
            <button
              type="button"
              onClick={() => setCreateCalendarOpen(true)}
              aria-label="Create calendar"
              className="grid h-7 w-7 place-items-center rounded-full border border-line bg-surface text-muted transition hover:border-teal/40 hover:text-teal"
            >
              <Plus size={14} weight="bold" />
            </button>
          </div>

          <nav className="mt-3 flex-1 space-y-1 overflow-y-auto">{calendarList}</nav>

          <div className="mt-6 border-t border-line pt-4">
            <div className="flex items-center gap-2.5 rounded-2xl px-2 py-1.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-tint text-xs font-bold text-teal">
                {initials(user)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-strong">{displayName(user)}</p>
                <p className="truncate text-[10px] text-muted">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                title="Sign out"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition hover:text-strong"
              >
                <SignOut size={14} weight="bold" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 px-2">
              <span className="text-[10px] font-semibold text-muted">Appearance</span>
              <ThemeToggle />
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-line bg-paper/90 px-4 py-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 lg:hidden">
                <button
                  type="button"
                  onClick={onBackHome}
                  aria-label="Back to BriefReady"
                  title="Back to BriefReady"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:border-teal/40 hover:text-teal"
                >
                  <ArrowLeft size={17} weight="bold" />
                </button>
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white">
                  <CalendarDots size={18} weight="fill" />
                </span>
                <div>
                  <p className="font-display text-base font-semibold leading-none text-strong">
                    BriefReady Calendar
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-muted">{user.email}</p>
                </div>
              </div>

              <div className="hidden min-w-0 lg:block">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal">
                  Workspace
                </p>
                <div className="mt-1 flex items-center gap-2">
                  {selectedCalendar && (
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: colorMeta(selectedCalendar.color).hex }}
                    />
                  )}
                  <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-strong">
                    {selectedCalendar ? selectedCalendar.name : 'All calendars'}
                  </h1>
                  {selectedCalendar && (
                    <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                      {selectedCalendar.role}
                    </span>
                  )}
                </div>
                {selectedCalendar?.description && (
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {selectedCalendar.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActionNotice('')
                    setTrashOpen(true)
                  }}
                  aria-label={`Open trash, ${trashedCalendars.length} ${
                    trashedCalendars.length === 1 ? 'calendar' : 'calendars'
                  }`}
                  title="Open trash"
                  className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-bold text-muted transition hover:border-missing/30 hover:bg-missing-bg hover:text-missing lg:hidden"
                >
                  <Trash size={15} weight="bold" />
                  <span>{trashedCalendars.length}</span>
                </button>

                <select
                  value={selectedId}
                  onChange={(event) => setSelectedId(event.target.value)}
                  aria-label="Choose calendar"
                  className="field h-10 w-auto max-w-[180px] py-0 text-xs font-bold lg:hidden"
                >
                  <option value="all">All calendars</option>
                  {calendars.map((calendar) => (
                    <option key={calendar.id} value={calendar.id}>
                      {calendar.name}
                    </option>
                  ))}
                </select>

                {selectedCalendar && (
                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2.5 text-xs font-bold text-strong transition hover:border-teal/40 hover:text-teal"
                  >
                    <UsersThree size={15} weight="bold" />
                    Team
                  </button>
                )}

                {selectedCalendar?.role === 'owner' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionNotice('')
                      setCalendarToTrash(selectedCalendar)
                    }}
                    aria-label={`Move ${selectedCalendar.name} to trash`}
                    title="Move calendar to trash"
                    className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-muted transition hover:border-missing/30 hover:bg-missing-bg hover:text-missing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-missing/40"
                  >
                    <Trash size={16} weight="bold" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openCreateEvent()}
                  disabled={!canCreate}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={15} weight="bold" />
                  New event
                </button>

                <div className="lg:hidden">
                  <ThemeToggle />
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sign out"
                  className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-muted transition hover:text-strong lg:hidden"
                >
                  <SignOut size={16} weight="bold" />
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
            {actionError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-2xl border border-missing/20 bg-missing-bg px-4 py-3 text-xs font-semibold leading-5 text-missing"
              >
                <span className="flex items-start gap-2">
                  <WarningCircle size={16} weight="bold" className="mt-0.5 shrink-0" />
                  {actionError}
                </span>
                <button
                  type="button"
                  onClick={() => setActionError('')}
                  aria-label="Dismiss error"
                >
                  <X size={15} weight="bold" />
                </button>
              </div>
            )}

            {actionNotice && (
              <div
                role="status"
                className="flex items-start justify-between gap-3 rounded-2xl border border-confirmed/20 bg-confirmed-bg px-4 py-3 text-xs font-semibold leading-5 text-confirmed"
              >
                <span className="flex items-start gap-2">
                  <Check size={16} weight="bold" className="mt-0.5 shrink-0" />
                  {actionNotice}
                </span>
                <button
                  type="button"
                  onClick={() => setActionNotice('')}
                  aria-label="Dismiss notice"
                >
                  <X size={15} weight="bold" />
                </button>
              </div>
            )}

            {invites.length > 0 && (
              <section className="rounded-2xl border border-teal/20 bg-teal-tint/70 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-teal">
                  <EnvelopeSimple size={16} weight="bold" />
                  {invites.length === 1 ? 'You have an invitation' : `You have ${invites.length} invitations`}
                </div>
                <div className="mt-2.5 space-y-2">
                  {invites.map((invite) => (
                    <div
                      key={invite.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal/15 bg-surface px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-strong">
                          {invite.calendarName}{' '}
                          <span className="text-xs font-medium text-muted">
                            · {invite.role} access
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          Invited by {invite.invitedByLabel || invite.invitedByEmail || 'the owner'} for {invite.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleInviteResponse(invite, 'accept')}
                          disabled={respondingId === invite.id}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-[11px] font-bold text-white transition hover:bg-primary-hover disabled:opacity-60"
                        >
                          <Check size={13} weight="bold" />
                          {respondingId === invite.id ? 'Working…' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInviteResponse(invite, 'decline')}
                          disabled={respondingId === invite.id}
                          className="rounded-full border border-line bg-surface px-3.5 py-2 text-[11px] font-bold text-muted transition hover:text-strong disabled:opacity-60"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {calendars.length === 0 ? (
              <section className="grid min-h-[52vh] place-items-center rounded-3xl border border-line bg-surface p-8 text-center shadow-sm">
                <div className="max-w-md">
                  <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-teal-tint text-teal">
                    <CalendarPlus size={30} weight="bold" />
                  </span>
                  <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.2em] text-teal">
                    Start here
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-strong">
                    Create your first calendar
                  </h2>
                  <p className="mt-3 text-sm leading-7 text-muted">
                    Give a project or team its own place to plan. You can invite editors and
                    viewers once it exists.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreateCalendarOpen(true)}
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
                  >
                    <Plus size={17} weight="bold" /> New calendar
                  </button>
                </div>
              </section>
            ) : (
              <section className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_18px_50px_-36px_rgba(16,38,61,0.45)]">
                {eventsError && (
                  <div className="flex items-center justify-between gap-3 border-b border-missing/15 bg-missing-bg px-4 py-2.5 text-xs font-semibold text-missing">
                    <span>{eventsError}</span>
                    <button
                      type="button"
                      onClick={() => setRefreshKey((current) => current + 1)}
                      className="font-bold underline"
                    >
                      Retry
                    </button>
                  </div>
                )}
                {eventsLoading && (
                  <div className="pointer-events-none absolute right-4 top-4 z-20 flex items-center gap-2 rounded-full border border-line bg-surface/95 px-3 py-1.5 text-[11px] font-semibold text-muted shadow-sm">
                    <SpinnerGap size={13} weight="bold" className="animate-spin text-teal" />
                    Syncing
                  </div>
                )}
                <div className="p-2 sm:p-3">
                  <CalendarCanvas
                    events={events}
                    onEventClick={handleEventClick}
                    onCreateAt={openCreateEvent}
                  />
                </div>
              </section>
            )}

            <p className="px-1 pb-2 text-[11px] text-muted">
              {calendars.length === 0
                ? 'Create a calendar to start scheduling events.'
                : canCreate
                  ? 'Tip: click or drag across dates and time slots to plan an event. Drag in the all-day row for multi-day items.'
                  : 'You have view-only access. Ask a calendar owner for editor access to add events.'}
            </p>
          </main>
        </div>
      </div>

      {eventDialog && (
        <EventDialog
          mode={eventDialog.mode}
          event={eventDialog.event}
          calendars={calendars}
          initialCalendarId={eventDialog.calendarId}
          initialStart={eventDialog.startLocal}
          initialEnd={eventDialog.endLocal}
          initialAllDay={eventDialog.allDay}
          canEdit={eventDialog.canEdit}
          onClose={() => setEventDialog(null)}
          onSaved={handleEventSaved}
          onDeleted={handleEventDeleted}
        />
      )}

      {shareOpen && selectedCalendar && (
        <ShareDialog
          calendar={selectedCalendar}
          onClose={() => setShareOpen(false)}
          onCalendarUpdated={handleCalendarChanged}
          onTrashed={handleCalendarTrashed}
        />
      )}

      {calendarToTrash && (
        <TrashCalendarDialog
          calendar={calendarToTrash}
          onClose={() => setCalendarToTrash(null)}
          onTrashed={handleCalendarTrashed}
        />
      )}

      {trashOpen && (
        <TrashDialog
          trashedCalendars={trashedCalendars}
          onClose={() => setTrashOpen(false)}
          onRestored={handleCalendarRestored}
          onDeleted={handleCalendarDeleted}
        />
      )}

      {createCalendarOpen && (
        <CalendarFormDialog
          onClose={() => setCreateCalendarOpen(false)}
          onCreated={refreshCalendars}
          onSelect={setSelectedId}
        />
      )}
    </div>
  )
}
