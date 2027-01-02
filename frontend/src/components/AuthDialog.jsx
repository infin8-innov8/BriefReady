import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CheckCircle,
  EnvelopeSimple,
  Lock,
  User,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import {
  loginAccount,
  registerAccount,
  requestPasswordReset,
  resendEmailOtp,
  resetPasswordWithOtp,
  verifyEmailOtp,
} from '../auth'
import { useCaptchaConfig } from '../captcha'
import CaptchaWidget from './CaptchaWidget'

const INVALID_EMAIL_MESSAGE = 'Email is not valid. Enter an email address like name@example.com.'

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export default function AuthDialog({
  mode,
  initialEmail = '',
  onModeChange,
  onClose,
  onAuthenticated,
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(initialEmail || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('form')
  const [pending, setPending] = useState(null)
  const [verifiedAccount, setVerifiedAccount] = useState(null)
  const [resendIn, setResendIn] = useState(0)
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaResetKey, setCaptchaResetKey] = useState(0)
  const [resetStep, setResetStep] = useState(null)
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirmPassword, setResetConfirmPassword] = useState('')
  const { config: captchaConfig, error: captchaConfigError } = useCaptchaConfig()
  const isSignUp = mode === 'signup'
  const captchaRequired = captchaConfig?.enabled === true

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      if (step === 'success' && verifiedAccount) onAuthenticated(verifiedAccount)
      else onClose()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose, onAuthenticated, step, verifiedAccount])

  useEffect(() => {
    setError('')
    setInfo('')
    setStep('form')
    setPending(null)
    setVerifiedAccount(null)
    setCode('')
    setConfirmPassword('')
    setResendIn(0)
    setResetStep(null)
    setResetNewPassword('')
    setResetConfirmPassword('')
    setCaptchaToken('')
  }, [mode])

  useEffect(() => {
    if (step !== 'success' || !verifiedAccount) return undefined
    const timer = window.setTimeout(
      () => onAuthenticated(verifiedAccount),
      1800,
    )
    return () => window.clearTimeout(timer)
  }, [step, verifiedAccount, onAuthenticated])

  useEffect(() => {
    if ((step !== 'otp' && resetStep !== 'otp') || resendIn <= 0) return undefined
    const timer = window.setTimeout(() => setResendIn((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [step, resetStep, resendIn])

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    const cleanEmail = email.trim().toLowerCase()
    const cleanName = name.trim()

    if (isSignUp && cleanName.length < 2) {
      setError('Enter your name to create an account.')
      return
    }
    if (!isValidEmail(cleanEmail)) {
      setError(INVALID_EMAIL_MESSAGE)
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (isSignUp && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (!captchaConfig) {
      setError(
        captchaConfigError || 'Security check is still loading. Please wait a moment and try again.',
      )
      return
    }
    if (captchaRequired && !captchaToken) {
      setError('Complete the security check before continuing.')
      return
    }

    setSubmitting(true)
    setError('')
    setInfo('')
    try {
      const challenge = isSignUp
        ? await registerAccount({
            name: cleanName,
            email: cleanEmail,
            password,
            confirmPassword,
            captchaToken: captchaRequired ? captchaToken : '',
          })
        : await loginAccount({
            email: cleanEmail,
            password,
            captchaToken: captchaRequired ? captchaToken : '',
          })
      setPending({
        email: challenge.email || cleanEmail,
        purpose: challenge.purpose || (isSignUp ? 'signup' : 'login'),
      })
      setCode('')
      setResendIn(challenge.resend_after_seconds ?? 60)
      setStep('otp')
    } catch (submitError) {
      setError(submitError?.message || 'Could not complete authentication. Please try again.')
      setCaptchaToken('')
      setCaptchaResetKey((value) => value + 1)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleForgotRequest(event) {
    event.preventDefault()
    if (submitting) return
    const cleanEmail = email.trim().toLowerCase()
    if (!isValidEmail(cleanEmail)) {
      setError(INVALID_EMAIL_MESSAGE)
      return
    }

    setSubmitting(true)
    setError('')
    setInfo('')
    try {
      const challenge = await requestPasswordReset({ email: cleanEmail })
      setPending({
        email: challenge.email || cleanEmail,
        purpose: challenge.purpose || 'password_reset',
      })
      setCode('')
      setResetNewPassword('')
      setResetConfirmPassword('')
      setResendIn(challenge.resend_after_seconds ?? 60)
      setResetStep('otp')
    } catch (requestError) {
      setError(requestError?.message || 'Could not send a reset code. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResetSubmit(event) {
    event.preventDefault()
    if (submitting || !pending) return
    if (code.length !== 6) {
      setError('Enter the 6-digit verification code.')
      return
    }
    if (resetNewPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError('New passwords do not match.')
      return
    }

    setSubmitting(true)
    setError('')
    setInfo('')
    try {
      const payload = await resetPasswordWithOtp({
        email: pending.email,
        code,
        newPassword: resetNewPassword,
        confirmPassword: resetConfirmPassword,
      })
      setCode('')
      setResetNewPassword('')
      setResetConfirmPassword('')
      setInfo(payload?.message || 'Your password has been reset.')
      setResetStep('success')
    } catch (resetError) {
      setError(resetError?.message || 'Could not reset your password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleVerify(event) {
    event.preventDefault()
    if (submitting || !pending) return
    if (code.length !== 6) {
      setError('Enter the 6-digit verification code.')
      return
    }
    verifyPendingCode()
  }

  async function verifyPendingCode() {
    if (submitting || !pending) return
    if (code.length !== 6) {
      setError('Enter the 6-digit verification code.')
      return
    }

    setSubmitting(true)
    setError('')
    setInfo('')
    try {
      const account = await verifyEmailOtp({ ...pending, code })
      setVerifiedAccount(account)
      setCode('')
      setError('')
      setStep('success')
    } catch (verifyError) {
      setError(verifyError?.message || 'Could not verify the code. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleClose() {
    if (step === 'success' && verifiedAccount) onAuthenticated(verifiedAccount)
    else onClose()
  }

  async function handleResend() {
    if (!pending || resendIn > 0 || submitting) return
    setSubmitting(true)
    setError('')
    setInfo('')
    try {
      const challenge = await resendEmailOtp(pending)
      setResendIn(challenge.resend_after_seconds ?? 60)
      setInfo(`A new code was sent to ${pending.email}.`)
    } catch (resendError) {
      if (resendError?.retryAfter) setResendIn(resendError.retryAfter)
      setError(resendError?.message || 'Could not resend the code. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleChangeEmail() {
    setStep('form')
    setPending(null)
    setCode('')
    setInfo('')
    setError('')
    setResendIn(0)
    setResetStep(null)
  }

  function handleForgotStart() {
    setError('')
    setInfo('')
    setResetStep('email')
  }

  function handleForgotChangeEmail() {
    setResetStep('email')
    setPending(null)
    setCode('')
    setResetNewPassword('')
    setResetConfirmPassword('')
    setInfo('')
    setError('')
    setResendIn(0)
  }

  function handleBackToSignIn() {
    setResetStep(null)
    setPending(null)
    setCode('')
    setInfo('')
    setError('')
    setResendIn(0)
    setResetNewPassword('')
    setResetConfirmPassword('')
  }

  const badgeLabel = resetStep === 'success'
    ? 'Password reset'
    : resetStep
      ? 'Reset password'
      : step === 'success'
        ? 'Verified'
        : step === 'otp'
          ? isSignUp
            ? 'Verify email'
            : 'Two-step sign in'
          : isSignUp
            ? 'Create account'
            : 'Welcome back'

  const heading = resetStep === 'success'
    ? 'Password updated.'
    : resetStep === 'otp'
      ? 'Check your inbox.'
      : resetStep === 'email'
        ? 'Forgot your password?'
        : step === 'success'
          ? 'You’re verified.'
          : step === 'otp'
            ? 'Check your inbox.'
            : isSignUp
              ? 'Save your briefs.'
              : 'Sign in to BriefReady.'

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto p-4">
      <button
        type="button"
        aria-label="Close account dialog"
        className="fixed inset-0 cursor-default bg-navy-deep/55 backdrop-blur-sm"
        onClick={handleClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        className="relative my-6 w-full max-w-md rounded-[28px] border border-line bg-surface p-6 shadow-[0_30px_90px_-25px_rgba(16,38,61,0.55)] dark:shadow-[0_30px_90px_-25px_rgba(0,0,0,0.75)] sm:p-8"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={handleClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition hover:text-strong"
        >
          <X size={17} weight="bold" />
        </button>

        <span className="inline-flex items-center rounded-full bg-teal/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal ring-1 ring-teal/15">
          {badgeLabel}
        </span>
        <h2
          id="auth-dialog-title"
          className="mt-4 font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-strong"
        >
          {heading}
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          {resetStep === 'success'
            ? 'Your password has been reset and all active sessions were signed out. Sign in with your new password.'
            : resetStep === 'otp'
              ? `We sent a 6-digit code to ${pending?.email}. Enter it below and choose a new password.`
              : resetStep === 'email'
                ? 'Enter your account email and we’ll send a one-time code to reset your password.'
                : step === 'success'
                  ? 'Your email is verified and you’re signed in. Opening BriefReady now…'
                  : step === 'otp'
                    ? `We sent a 6-digit code to ${pending?.email}. Enter it below to ${
                        isSignUp ? 'finish creating your account' : 'sign in'
                      }.`
                    : isSignUp
                      ? 'Create an account to save drafts and revisit them later. We’ll email a code to verify it’s you.'
                      : 'Sign in to unlock saved drafts and request history on any device. We’ll email a one-time code to verify it’s you.'}
        </p>

        {resetStep === 'success' ? (
          <div role="status" className="mt-6 space-y-4">
            <p className="flex items-start gap-2.5 rounded-2xl border border-confirmed/25 bg-confirmed-bg px-4 py-3.5 text-sm font-semibold leading-6 text-confirmed">
              <CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0" />
              {info || 'Your password has been reset.'}
            </p>
            <button
              type="button"
              onClick={handleBackToSignIn}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-white transition hover:bg-primary-hover"
            >
              Back to sign in
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        ) : step === 'success' ? (
          <div role="status" className="mt-6 space-y-4">
            <p className="flex items-start gap-2.5 rounded-2xl border border-confirmed/25 bg-confirmed-bg px-4 py-3.5 text-sm font-semibold leading-6 text-confirmed">
              <CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0" />
              Verification successful. Your BriefReady account is ready.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-white transition hover:bg-primary-hover"
            >
              Continue to BriefReady
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        ) : (
        <form
          noValidate
          onSubmit={
            resetStep === 'otp'
              ? handleResetSubmit
              : resetStep === 'email'
                ? handleForgotRequest
                : step === 'otp'
                  ? handleVerify
                  : handleSubmit
          }
          className="mt-6 space-y-4"
        >
          {resetStep === 'otp' ? (
            <>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Verification code
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                    if (error) setError('')
                  }}
                  placeholder="000000"
                  className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-strong outline-none transition placeholder:text-muted/30 focus:border-teal focus:ring-2 focus:ring-teal/15"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  New password
                </span>
                <span className="relative mt-1.5 block">
                  <Lock
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={resetNewPassword}
                    onChange={(event) => {
                      setResetNewPassword(event.target.value)
                      if (error) setError('')
                    }}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                  />
                </span>
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Confirm new password
                </span>
                <span className="relative mt-1.5 block">
                  <Lock
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={resetConfirmPassword}
                    onChange={(event) => {
                      setResetConfirmPassword(event.target.value)
                      if (error) setError('')
                    }}
                    placeholder="Re-enter your new password"
                    className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                  />
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleForgotChangeEmail}
                  className="font-bold text-muted underline-offset-2 transition hover:text-strong hover:underline"
                >
                  Use a different email
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendIn > 0 || submitting}
                  className="font-bold text-teal underline-offset-2 transition hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline"
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                </button>
              </div>
            </>
          ) : resetStep === 'email' ? (
            <>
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
                    autoFocus
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (error) setError('')
                    }}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                  />
                </span>
              </label>
              <button
                type="button"
                onClick={handleBackToSignIn}
                className="text-xs font-bold text-muted underline-offset-2 transition hover:text-strong hover:underline"
              >
                Back to sign in
              </button>
            </>
          ) : step === 'otp' ? (
            <>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Verification code
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                    if (error) setError('')
                  }}
                  placeholder="000000"
                  className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-strong outline-none transition placeholder:text-muted/30 focus:border-teal focus:ring-2 focus:ring-teal/15"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleChangeEmail}
                  className="font-bold text-muted underline-offset-2 transition hover:text-strong hover:underline"
                >
                  Use a different email
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendIn > 0 || submitting}
                  className="font-bold text-teal underline-offset-2 transition hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline"
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                </button>
              </div>
            </>
          ) : (
            <>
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
                      className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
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
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (error) setError('')
                    }}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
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
                    className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                  />
                </span>
              </label>

              {!isSignUp && step === 'form' && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={handleForgotStart}
                    className="text-xs font-bold text-teal underline-offset-2 transition hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {isSignUp && (
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                    Confirm password
                  </span>
                  <span className="relative mt-1.5 block">
                    <Lock
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                    />
                  </span>
                </label>
              )}
            </>
          )}

          {!resetStep && step === 'form' && captchaConfig?.enabled !== false && (
            <CaptchaWidget
              key={isSignUp ? 'signup' : 'login'}
              action={isSignUp ? 'signup' : 'login'}
              resetKey={captchaResetKey}
              onTokenChange={(token) => {
                setCaptchaToken(token)
                if (error && token) setError('')
              }}
            />
          )}

          {info && (
            <p className="flex items-start gap-2 rounded-xl border border-confirmed/20 bg-confirmed-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-confirmed">
              <CheckCircle size={16} className="mt-0.5 shrink-0" />
              {info}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing"
            >
              <WarningCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? 'Please wait…'
              : resetStep === 'otp'
                ? 'Reset password'
                : resetStep === 'email'
                  ? 'Send reset code'
                  : step === 'otp'
                    ? isSignUp
                      ? 'Verify email'
                      : 'Verify & sign in'
                    : isSignUp
                      ? 'Send verification code'
                      : 'Send sign-in code'}
            <ArrowRight size={16} weight="bold" />
          </button>
        </form>
        )}

        {step === 'form' && !resetStep && (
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
        )}
        <p className="mt-1.5 text-center text-[11px] leading-5 text-muted">
          By continuing, you agree to our{' '}
          <a
            href="/terms"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-teal underline-offset-2 hover:underline"
          >
            Terms &amp; Conditions
          </a>{' '}
          and{' '}
          <a
            href="/privacy"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-teal underline-offset-2 hover:underline"
          >
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  )
}
