import { useEffect, useState } from 'react'
import {
  ArrowRight,
  EnvelopeSimple,
  Lock,
  User,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { findAccount, registerAccount, saveUser } from '../auth'

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export default function AuthDialog({ mode, onModeChange, onClose, onAuthenticated }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const isSignUp = mode === 'signup'

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    setError('')
  }, [mode])

  function handleSubmit(event) {
    event.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    const cleanName = name.trim()

    if (isSignUp && cleanName.length < 2) {
      setError('Enter your name to create an account.')
      return
    }
    if (!isValidEmail(cleanEmail)) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (isSignUp) {
      if (findAccount(cleanEmail)) {
        setError('An account already exists for this email. Try signing in instead.')
        return
      }
      const account = registerAccount({ name: cleanName, email: cleanEmail })
      onAuthenticated(account)
      return
    }

    const account = findAccount(cleanEmail)
    if (!account) {
      setError('No account found for this email in this browser. Create one first.')
      return
    }
    saveUser(account)
    onAuthenticated(account)
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto p-4">
      <button
        type="button"
        aria-label="Close account dialog"
        className="fixed inset-0 cursor-default bg-navy-deep/55 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        className="relative my-6 w-full max-w-md rounded-[28px] border border-line bg-paper p-6 shadow-[0_30px_90px_-25px_rgba(16,38,61,0.55)] sm:p-8"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-muted transition hover:text-navy"
        >
          <X size={17} weight="bold" />
        </button>

        <span className="inline-flex items-center rounded-full bg-teal/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal ring-1 ring-teal/15">
          {isSignUp ? 'Create account' : 'Welcome back'}
        </span>
        <h2
          id="auth-dialog-title"
          className="mt-4 font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-navy"
        >
          {isSignUp ? 'Save your briefs.' : 'Sign in to BriefReady.'}
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          {isSignUp
            ? 'Create an account to save drafts and revisit them later. You can keep using the core flow as a guest.'
            : 'Sign in to unlock saved drafts and request history on this browser.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isSignUp && (
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                Full name
              </span>
              <span className="relative mt-1.5 block">
                <User
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-line bg-white py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                />
              </span>
            </label>
          )}

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Email</span>
            <span className="relative mt-1.5 block">
              <EnvelopeSimple
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-line bg-white py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
              />
            </span>
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Password</span>
            <span className="relative mt-1.5 block">
              <Lock
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-line bg-white py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
              />
            </span>
          </label>

          {error && (
            <p className="flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
              <WarningCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue"
          >
            {isSignUp ? 'Create account' : 'Sign in'}
            <ArrowRight size={16} weight="bold" />
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-muted">
          {isSignUp ? 'Already have an account?' : 'New to BriefReady?'}{' '}
          <button
            type="button"
            onClick={() => onModeChange(isSignUp ? 'signin' : 'signup')}
            className="font-bold text-teal underline-offset-2 hover:underline"
          >
            {isSignUp ? 'Sign in' : 'Create an account'}
          </button>
        </p>
        <p className="mt-5 border-t border-line pt-4 text-center text-[11px] leading-5 text-muted">
          Preview mode: account details stay in this browser. Passwords are never stored.
        </p>
      </div>
    </div>
  )
}
