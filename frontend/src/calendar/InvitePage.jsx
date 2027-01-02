import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDots,
  Check,
  EnvelopeSimple,
  SignIn,
  SpinnerGap,
  UserPlus,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { api } from './calendarApi'

const roleCopy = {
  editor: 'Can create, edit, and delete events.',
  viewer: 'Can view events without making changes.',
}

export default function InvitePage({
  token,
  user,
  onOpenAuth,
  onLogout,
  onResponded,
  onBackHome,
}) {
  const [invite, setInvite] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const payload = await api.inviteDetail(token)
        if (active) {
          setInvite(payload.invitation)
          setError('')
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError?.message || 'This invitation is invalid or has already been used.',
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [token])

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-4">
        <div className="flex items-center gap-3 text-sm font-semibold text-muted">
          <SpinnerGap size={19} weight="bold" className="animate-spin text-teal" />
          Loading invitation…
        </div>
      </div>
    )
  }

  if (error || !invite) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-4">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-sm">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-missing-bg text-missing">
            <WarningCircle size={24} weight="bold" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-strong">
            Invitation unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {error || 'Ask the calendar owner for a new invitation link.'}
          </p>
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault()
              onBackHome()
            }}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-xs font-bold text-white transition hover:bg-primary-hover"
          >
            <ArrowLeft size={15} weight="bold" /> Back to BriefReady
          </a>
        </div>
      </div>
    )
  }

  const emailMatches =
    Boolean(user) && (user.email || '').toLowerCase() === (invite.email || '').toLowerCase()
  const inviterLabel =
    invite.invitedByLabel || invite.invitedByName || invite.invitedByEmail || ''
  const rolePhrase = invite.role === 'editor' ? 'an editor' : 'a viewer'
  const accountExists = Boolean(invite.accountExists)

  async function respond(action) {
    if (busy) return
    setBusy(action)
    setActionError('')
    try {
      if (action === 'accept') {
        await api.acceptInvite(token)
      } else {
        await api.declineInvite(token)
      }
      onResponded(action, invite)
    } catch (requestError) {
      setActionError(requestError?.message || 'Could not update this invitation.')
      setBusy('')
    }
  }

  return (
    <div className="auth-page grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-lg overflow-hidden rounded-[28px] border border-line bg-surface shadow-[0_30px_80px_-40px_rgba(16,38,61,0.45)]">
        <div className="auth-brand-panel px-7 py-7 text-white">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/20 bg-white/10">
              <CalendarDots size={21} weight="fill" />
            </span>
            <div>
              <p className="font-display text-xl font-semibold leading-none">BriefReady</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/65">
                Calendar invitation
              </p>
            </div>
          </div>
          <h1 className="mt-8 font-display text-3xl font-semibold leading-tight tracking-tight">
            You&apos;re invited to {invite.calendarName}
          </h1>
          <p className="mt-3 text-sm leading-6 text-white/72">
            {inviterLabel
              ? `${inviterLabel} added you as ${rolePhrase}.`
              : `You were invited as ${rolePhrase}.`}
          </p>
        </div>

        <div className="space-y-5 px-7 py-6">
          <div className="grid gap-3 rounded-2xl border border-line bg-paper/60 p-4 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
                Invited email
              </p>
              <p className="mt-1 break-all text-sm font-semibold text-strong">{invite.email}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Role</p>
              <p className="mt-1 text-sm font-semibold capitalize text-strong">{invite.role}</p>
              <p className="mt-0.5 text-[11px] leading-5 text-muted">
                {roleCopy[invite.role] || ''}
              </p>
            </div>
          </div>

          {!user ? (
            <div className="rounded-2xl border border-teal/20 bg-teal-tint/70 px-4 py-4">
              <p className="flex items-start gap-2.5 text-xs leading-5 text-muted">
                <EnvelopeSimple size={17} weight="bold" className="mt-0.5 shrink-0 text-teal" />
                <span>
                  {accountExists ? (
                    <>
                      Sign in to your BriefReady account with{' '}
                      <span className="font-semibold text-strong">{invite.email}</span> to respond
                      to this invitation.
                    </>
                  ) : (
                    <>
                      Create a BriefReady account with{' '}
                      <span className="font-semibold text-strong">{invite.email}</span> to respond
                      to this invitation.
                    </>
                  )}
                </span>
              </p>
              <div className="mt-3.5">
                {accountExists ? (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin', invite.email)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
                  >
                    <SignIn size={16} weight="bold" />
                    Sign in
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup', invite.email)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
                  >
                    <UserPlus size={16} weight="bold" />
                    Create account
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-2.5 rounded-2xl border border-line px-4 py-3">
                <EnvelopeSimple size={17} weight="bold" className="mt-0.5 shrink-0 text-teal" />
                <p className="text-xs leading-5 text-muted">
                  Signed in as <span className="font-semibold text-strong">{user.email}</span>
                </p>
              </div>

              {!emailMatches && (
                <div className="rounded-2xl border border-unclear/25 bg-unclear-bg px-4 py-3">
                  <p className="text-xs font-semibold leading-5 text-unclear">
                    This invitation was sent to {invite.email}. Sign in with that email address to
                    accept it.
                  </p>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="mt-2.5 rounded-full border border-unclear/30 bg-surface px-3.5 py-1.5 text-[11px] font-bold text-unclear transition hover:bg-amber-tint"
                  >
                    Sign out
                  </button>
                </div>
              )}

              {actionError && (
                <p
                  role="alert"
                  className="rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-3 text-xs font-semibold leading-5 text-missing"
                >
                  {actionError}
                </p>
              )}

              {emailMatches && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => respond('accept')}
                    disabled={Boolean(busy)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover disabled:opacity-60"
                  >
                    {busy === 'accept' ? (
                      <SpinnerGap size={16} weight="bold" className="animate-spin" />
                    ) : (
                      <Check size={16} weight="bold" />
                    )}
                    {busy === 'accept' ? 'Accepting…' : 'Accept invitation'}
                  </button>
                  <button
                    type="button"
                    onClick={() => respond('decline')}
                    disabled={Boolean(busy)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 py-3 text-sm font-bold text-muted transition hover:border-missing/30 hover:text-missing disabled:opacity-60"
                  >
                    {busy === 'decline' ? (
                      <SpinnerGap size={16} weight="bold" className="animate-spin" />
                    ) : (
                      <X size={16} weight="bold" />
                    )}
                    {busy === 'decline' ? 'Declining…' : 'Decline'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onLogout}
                className="w-full text-center text-xs font-semibold text-muted transition hover:text-strong"
              >
                Not you? Sign out
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-semibold text-muted transition hover:text-strong"
          >
            <ArrowLeft size={14} weight="bold" />
            Back to BriefReady
          </button>
        </div>
      </div>
    </div>
  )
}
