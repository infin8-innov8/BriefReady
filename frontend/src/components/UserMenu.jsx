import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CalendarDots,
  ClockCounterClockwise,
  FloppyDisk,
  LockKey,
  SignIn,
  SignOut,
  User,
  UserPlus,
} from '@phosphor-icons/react'

function getInitials(user) {
  const parts = user?.name?.trim().split(/\s+/).filter(Boolean) ?? []
  if (!parts.length) return (user?.email?.[0] ?? 'U').toUpperCase()
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export default function UserMenu({
  user,
  onOpenAuth,
  onSignOut,
  onNewBrief,
  onOpenCalendar,
  onOpenChangePassword,
}) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function openAuth(mode) {
    setOpen(false)
    onOpenAuth(mode)
  }

  function startBrief() {
    setOpen(false)
    onNewBrief()
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label={user ? `Account menu for ${user.name}` : 'Open account menu'}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-11 w-11 items-center justify-center rounded-full border text-sm font-bold transition ${
          user
            ? 'border-teal/30 bg-teal-solid text-white shadow-sm hover:bg-primary-hover'
            : 'border-line bg-surface text-strong hover:border-teal/50 hover:bg-soft'
        }`}
      >
        {user ? getInitials(user) : <User size={20} weight="bold" />}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+0.65rem)] z-[70] w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-[0_24px_60px_-20px_rgba(16,38,61,0.35)]"
        >
          {user ? (
            <>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-solid text-sm font-bold text-white">
                  {getInitials(user)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-strong">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-soft p-3">
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-teal">
                  <span className="h-1.5 w-1.5 rounded-full bg-confirmed" />
                  Signed in
                </p>
                <div className="mt-2.5 space-y-2 text-xs font-semibold text-muted">
                  <p className="flex items-center gap-2">
                    <FloppyDisk size={15} className="text-teal" />
                    Save drafts to revisit later
                  </p>
                  <p className="flex items-center gap-2">
                    <ClockCounterClockwise size={15} className="text-teal" />
                    Request history unlocked
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={startBrief}
                className="mt-3 flex w-full items-center justify-between rounded-xl bg-primary px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover"
              >
                Start a new brief
                <ArrowRight size={15} weight="bold" />
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onOpenCalendar?.()
                }}
                className="mt-2 flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-muted transition hover:bg-soft hover:text-strong"
              >
                <CalendarDots size={16} />
                Calendar
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onOpenChangePassword?.()
                }}
                className="mt-2 flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-muted transition hover:bg-soft hover:text-strong"
              >
                <LockKey size={16} />
                Change password
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onSignOut()
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-muted transition hover:bg-soft hover:text-strong"
              >
                <SignOut size={16} />
                Sign out
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-soft text-strong">
                  <User size={20} weight="bold" />
                </span>
                <div>
                  <p className="text-sm font-bold text-strong">Guest mode</p>
                  <p className="text-xs text-muted">You can use BriefReady without an account.</p>
                </div>
              </div>

              <p className="mt-3 text-xs leading-5 text-muted">
                Sign in when you want to save drafts and revisit them later. Everything else stays
                open to guests.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openAuth('signup')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover"
                >
                  <UserPlus size={15} weight="bold" />
                  Sign up
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openAuth('signin')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs font-bold text-strong transition hover:border-teal/50 hover:bg-soft"
                >
                  <SignIn size={15} weight="bold" />
                  Sign in
                </button>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={startBrief}
                className="mt-2 flex w-full items-center justify-between rounded-xl bg-soft px-3.5 py-2.5 text-xs font-bold text-strong transition hover:bg-soft"
              >
                Start without an account
                <ArrowRight size={15} weight="bold" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
