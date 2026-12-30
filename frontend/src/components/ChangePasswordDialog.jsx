import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CheckCircle,
  EnvelopeSimple,
  Lock,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import {
  changePasswordAccount,
  requestPasswordReset,
  resendEmailOtp,
  resetPasswordWithOtp,
} from '../auth'

export default function ChangePasswordDialog({
  open,
  onClose,
  user,
}) {
  const [method, setMethod] = useState('password')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [otpStep, setOtpStep] = useState('request')
  const [code, setCode] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [info, setInfo] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (!open) return
    setMethod('password')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setOtpStep('request')
    setCode('')
    setResendIn(0)
    setInfo('')
    setSubmitting(false)
    setError('')
    setSuccess('')
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  useEffect(() => {
    if (method !== 'otp' || otpStep !== 'reset' || resendIn <= 0) return undefined
    const timer = window.setTimeout(() => setResendIn((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [method, otpStep, resendIn])

  if (!open) return null

  function resetOtpState() {
    setOtpStep('request')
    setCode('')
    setResendIn(0)
    setInfo('')
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setSuccess('')
  }

  function handleMethodChange(nextMethod) {
    if (submitting || nextMethod === method) return
    setMethod(nextMethod)
    setError('')
    setInfo('')
    setSuccess('')
    setCurrentPassword('')
    resetOtpState()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    if (!currentPassword) {
      setError('Enter your current password.')
      return
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setError('Choose a new password that is different from your current one.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const payload = await changePasswordAccount({
        currentPassword,
        newPassword,
        confirmPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess(payload?.message || 'Your password has been updated.')
    } catch (submitError) {
      setError(submitError?.message || 'Could not update your password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSendCode() {
    if (submitting) return
    if (!user?.email) {
      setError('No account email is available. Sign in again and retry.')
      return
    }
    setSubmitting(true)
    setError('')
    setInfo('')
    try {
      const challenge = await requestPasswordReset({ email: user.email })
      setOtpStep('reset')
      setCode('')
      setNewPassword('')
      setConfirmPassword('')
      setResendIn(challenge.resend_after_seconds ?? 60)
      setInfo(`We sent a 6-digit code to ${challenge.email || user.email}.`)
    } catch (requestError) {
      setError(requestError?.message || 'Could not send a reset code. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendCode() {
    if (submitting || resendIn > 0 || !user?.email) return
    setSubmitting(true)
    setError('')
    setInfo('')
    try {
      const challenge = await resendEmailOtp({ email: user.email, purpose: 'password_reset' })
      setResendIn(challenge.resend_after_seconds ?? 60)
      setInfo(`A new code was sent to ${challenge.email || user.email}.`)
    } catch (resendError) {
      if (resendError?.retryAfter) setResendIn(resendError.retryAfter)
      setError(resendError?.message || 'Could not resend the code. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleOtpReset(event) {
    event.preventDefault()
    if (submitting) return
    if (code.length !== 6) {
      setError('Enter the 6-digit verification code.')
      return
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const payload = await resetPasswordWithOtp({
        email: user?.email || '',
        code,
        newPassword,
        confirmPassword,
      })
      const message = payload?.message || 'Your password has been reset.'
      setCode('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess(message)
    } catch (resetError) {
      setError(resetError?.message || 'Could not reset your password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto p-4">
      <button
        type="button"
        aria-label="Close change password dialog"
        className="fixed inset-0 cursor-default bg-navy-deep/55 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        className="relative my-6 w-full max-w-md rounded-[28px] border border-line bg-surface p-6 shadow-[0_30px_90px_-25px_rgba(16,38,61,0.55)] dark:shadow-[0_30px_90px_-25px_rgba(0,0,0,0.75)] sm:p-8"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition hover:text-strong"
        >
          <X size={17} weight="bold" />
        </button>

        <span className="inline-flex items-center rounded-full bg-teal/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal ring-1 ring-teal/15">
          Account security
        </span>
        <h2
          id="change-password-title"
          className="mt-4 font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-strong"
        >
          Change password.
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          {method === 'password'
            ? 'Enter your current password, then choose a new one. Other signed-in devices will be signed out.'
            : 'Forgot your current password? We’ll email a one-time code so you can reset it.'}
        </p>

        {success ? (
          <div role="status" className="mt-6 space-y-4">
            <p className="flex items-start gap-2.5 rounded-2xl border border-confirmed/25 bg-confirmed-bg px-4 py-3.5 text-sm font-semibold leading-6 text-confirmed">
              <CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0" />
              {success}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-white transition hover:bg-primary-hover"
            >
              Done
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-soft p-1">
              <button
                type="button"
                onClick={() => handleMethodChange('password')}
                disabled={submitting}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                  method === 'password'
                    ? 'bg-surface text-strong shadow-sm'
                    : 'text-muted hover:text-strong'
                }`}
              >
                Use current password
              </button>
              <button
                type="button"
                onClick={() => handleMethodChange('otp')}
                disabled={submitting}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                  method === 'otp'
                    ? 'bg-surface text-strong shadow-sm'
                    : 'text-muted hover:text-strong'
                }`}
              >
                Email me a code
              </button>
            </div>

            {method === 'password' ? (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                    Current password
                  </span>
                  <span className="relative mt-1.5 block">
                    <Lock
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => {
                        setCurrentPassword(event.target.value)
                        if (error) setError('')
                      }}
                      placeholder="Your current password"
                      className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                    />
                  </span>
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
                      value={newPassword}
                      onChange={(event) => {
                        setNewPassword(event.target.value)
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
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value)
                        if (error) setError('')
                      }}
                      placeholder="Re-enter your new password"
                      className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                    />
                  </span>
                </label>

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
                  {submitting ? 'Updating password…' : 'Update password'}
                  <ArrowRight size={16} weight="bold" />
                </button>
              </form>
            ) : otpStep === 'request' ? (
              <div className="mt-5 space-y-4">
                <p className="flex items-start gap-2.5 rounded-2xl border border-line bg-soft px-4 py-3.5 text-xs leading-5 text-muted">
                  <EnvelopeSimple size={18} className="mt-0.5 shrink-0 text-teal" />
                  <span>
                    We’ll send the reset code to{' '}
                    <strong className="font-bold text-strong">{user?.email || 'your account email'}</strong>.
                  </span>
                </p>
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
                  type="button"
                  onClick={handleSendCode}
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? 'Sending code…' : 'Send reset code'}
                  <ArrowRight size={16} weight="bold" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleOtpReset} className="mt-5 space-y-4">
                {info && (
                  <p className="flex items-start gap-2 rounded-xl border border-confirmed/20 bg-confirmed-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-confirmed">
                    <CheckCircle size={16} className="mt-0.5 shrink-0" />
                    {info}
                  </p>
                )}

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
                      value={newPassword}
                      onChange={(event) => {
                        setNewPassword(event.target.value)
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
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value)
                        if (error) setError('')
                      }}
                      placeholder="Re-enter your new password"
                      className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-teal focus:ring-2 focus:ring-teal/15"
                    />
                  </span>
                </label>

                <div className="flex justify-end text-xs">
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={resendIn > 0 || submitting}
                    className="font-bold text-teal underline-offset-2 transition hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline"
                  >
                    {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                  </button>
                </div>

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
                  {submitting ? 'Resetting password…' : 'Reset password'}
                  <ArrowRight size={16} weight="bold" />
                </button>
              </form>
            )}
          </>
        )}

        <p className="mt-5 border-t border-line pt-4 text-center text-[11px] leading-5 text-muted">
          Your password is hashed on the server and never shown back to you.
        </p>
      </div>
    </div>
  )
}
