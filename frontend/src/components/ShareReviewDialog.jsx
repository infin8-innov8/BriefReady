import { useEffect, useRef, useState } from 'react'
import {
  ArrowClockwise,
  ArrowSquareOut,
  CaretDown,
  Check,
  Copy,
  DownloadSimple,
  EnvelopeSimple,
  LinkSimple,
  Prohibit,
  ShieldCheck,
  Sparkle,
  X,
} from '@phosphor-icons/react'
import {
  cancelClientReviewLink,
  createClientReviewLink,
  getClientReviewLink,
  getClientReviewStatus,
  updateClientReviewNotification,
} from '../api'
import { useCaptchaConfig } from '../captcha'
import { writeClipboardText } from '../clipboard'
import { downloadApprovedBrief } from '../draftBrief'
import CaptchaWidget from './CaptchaWidget'
import { ClientReviewSummary } from './ClientReviewSummary'
import HoldToDeleteButton from './HoldToDeleteButton'

const APPROVED_EXPORT_FORMATS = [
  { format: 'pdf', label: 'PDF', extension: '.pdf' },
  { format: 'md', label: 'Markdown', extension: '.md' },
  { format: 'docx', label: 'Word', extension: '.docx' },
  { format: 'txt', label: 'Plain text', extension: '.txt' },
]

function buildReviewUrl(review) {
  if (review?.url) return review.url
  return `${window.location.origin}${review?.path || ''}`
}

function buildGreeting(projectName, url) {
  const name = String(projectName || '').trim() || 'this project'
  return `Hi,

I’ve turned our conversation about ${name} into the final project scope. Please review it and approve it, request changes, or reject it here:

${url}

Thank you!`
}

function statusLabel(status) {
  if (status === 'approved') return 'Approved'
  if (status === 'rejected') return 'Rejected'
  if (status === 'changes_requested') return 'Changes requested'
  if (status === 'cancelled') return 'Cancelled'
  return 'Waiting for client'
}

function statusTone(status) {
  if (status === 'approved') return 'border-confirmed/25 bg-confirmed-bg text-confirmed'
  if (status === 'rejected') return 'border-missing/25 bg-missing-bg text-missing'
  if (status === 'changes_requested') return 'border-unclear/25 bg-unclear-bg text-unclear'
  if (status === 'cancelled') return 'border-line bg-soft text-muted'
  return 'border-line bg-soft text-muted'
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

function formatHistoryDate(isoDate) {
  if (!isoDate) return ''
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export default function ShareReviewDialog({
  open,
  onClose,
  sessionId,
  projectName,
  analysis,
  onReviewChange,
  isSignedIn = false,
}) {
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [review, setReview] = useState(null)
  const [greeting, setGreeting] = useState('')
  const [copiedTarget, setCopiedTarget] = useState(null)
  const [copyError, setCopyError] = useState('')
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exportingFormat, setExportingFormat] = useState(null)
  const [exportError, setExportError] = useState('')
  const [revising, setRevising] = useState(false)
  const [reviseError, setReviseError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [notifySaving, setNotifySaving] = useState(false)
  const [notifyError, setNotifyError] = useState('')
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaResetKey, setCaptchaResetKey] = useState(0)
  const [retryNonce, setRetryNonce] = useState(0)
  const { config: captchaConfig, error: captchaConfigError } = useCaptchaConfig()
  const captchaRequired = !isSignedIn && captchaConfig?.enabled !== false
  const captchaConfigPending = !isSignedIn && !captchaConfig && !captchaConfigError
  const onReviewChangeRef = useRef(onReviewChange)
  const reviewRef = useRef(review)

  useEffect(() => {
    onReviewChangeRef.current = onReviewChange
  }, [onReviewChange])

  useEffect(() => {
    reviewRef.current = review
  }, [review])

  function resetCaptcha() {
    setCaptchaToken('')
    setCaptchaResetKey((value) => value + 1)
  }

  useEffect(() => {
    if (!open) return undefined
    let active = true
    setLoading(true)
    setCreating(false)
    setError('')
    setCopyError('')
    setExportMenuOpen(false)
    setExportError('')
    setReviseError('')
    setRevising(false)
    setCancelling(false)
    setCancelError('')
    setNotifySaving(false)
    setNotifyError('')
    setCopiedTarget(null)
    setCaptchaToken('')
    setCaptchaResetKey((value) => value + 1)
    setReview(null)

    if (captchaConfigPending) {
      return () => {
        active = false
      }
    }

    async function loadReview() {
      try {
        if (captchaRequired) {
          // Guests can still open an existing approval link without re-verifying.
          // CAPTCHA is only enforced when a new request is created or revised.
          const existing = await getClientReviewStatus(sessionId)
          if (!active) return
          if (!existing) {
            setReview(null)
            return
          }
          if (existing.status !== 'pending') {
            setReview(existing)
            onReviewChangeRef.current?.(existing)
            setGreeting(
              buildGreeting(existing.projectName || projectName, buildReviewUrl(existing)),
            )
            return
          }
          const refreshed = await createClientReviewLink({
            sessionId,
            projectName,
            analysis,
          })
          if (!active) return
          setReview(refreshed)
          onReviewChangeRef.current?.(refreshed)
          setGreeting(
            buildGreeting(refreshed.projectName || projectName, buildReviewUrl(refreshed)),
          )
          return
        }

        const created = await createClientReviewLink({
          sessionId,
          projectName,
          analysis,
        })
        if (!active) return
        setReview(created)
        onReviewChangeRef.current?.(created)
        setGreeting(
          buildGreeting(created.projectName || projectName, buildReviewUrl(created)),
        )
      } catch (requestError) {
        if (!active) return
        setError(
          requestError?.message ||
            'Could not create a final approval link. Please try again.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    loadReview()

    return () => {
      active = false
    }
  }, [
    open,
    sessionId,
    isSignedIn,
    captchaConfig,
    captchaConfigError,
    captchaConfigPending,
    captchaRequired,
    retryNonce,
  ])

  useEffect(() => {
    if (!open) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  // Automatically pick up the client's response while the dialog is open.
  // Polling is paused while the tab is hidden and stops as soon as the link
  // leaves the pending state.
  useEffect(() => {
    if (!open || !review?.token || review.status !== 'pending') return undefined
    let active = true
    let inFlight = false

    async function pollStatus() {
      if (!active || inFlight || document.visibilityState === 'hidden') return
      inFlight = true
      try {
        const latest = await getClientReviewLink(review.token)
        if (!active) return
        const current = reviewRef.current
        if (!current || current.token !== latest?.token) return
        if (
          current.status === latest.status &&
          current.updatedAt === latest.updatedAt &&
          current.submittedAt === latest.submittedAt
        ) {
          return
        }
        reviewRef.current = latest
        setReview(latest)
        onReviewChangeRef.current?.(latest)
      } catch {
        // Keep the last known state; the next automatic poll will retry.
      } finally {
        inFlight = false
      }
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') pollStatus()
    }

    const timer = window.setInterval(pollStatus, 4000)
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', pollStatus)
    pollStatus()

    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', pollStatus)
    }
  }, [open, review?.token, review?.status])

  if (!open) return null

  const shareUrl = review ? buildReviewUrl(review) : ''
  const isPending = review?.status === 'pending'
  const isCancelled = review?.status === 'cancelled'
  const submitted = Boolean(review && !isPending && !isCancelled)
  const canCopy = Boolean(shareUrl)
  const scopeChanged = Boolean(
    review &&
      (review.projectName !== (projectName || '') ||
        stableStringify(review.analysis || {}) !== stableStringify(analysis || {})),
  )
  const canRevise = Boolean(
    review && ((submitted && scopeChanged) || isCancelled) && !revising,
  )

  async function copyText(target, text) {
    if (!text) return
    const copied = await writeClipboardText(text)
    if (!copied) {
      setCopyError('Copy failed. Select the text and copy it manually.')
      return
    }
    setCopyError('')
    setCopiedTarget(target)
    window.setTimeout(() => setCopiedTarget(null), 1800)
  }

  async function handleExport(format) {
    if (!review || review.status !== 'approved') return
    setExportMenuOpen(false)
    setExportError('')
    setExportingFormat(format)
    try {
      await downloadApprovedBrief(format, {
        analysis: review.analysis,
        projectName: review.projectName,
        approval: {
          clientName: review.response?.clientName,
          clientCompany: review.response?.clientCompany,
          submittedAt: review.submittedAt,
          statusLabel: 'Approved',
        },
      })
    } catch (requestError) {
      setExportError(requestError?.message || 'Could not export the approved brief.')
    } finally {
      setExportingFormat(null)
    }
  }

  async function handleRevise() {
    if (!review || revising) return
    if (captchaRequired && !captchaToken) {
      setReviseError('Complete the security check before creating a new request.')
      return
    }
    setRevising(true)
    setReviseError('')
    try {
      const revised = await createClientReviewLink({
        sessionId,
        projectName,
        analysis,
        revise: true,
        notifyOnResponse: review.notifyOnResponse ?? true,
        captchaToken: captchaRequired ? captchaToken : undefined,
      })
      setReview(revised)
      onReviewChangeRef.current?.(revised)
      setGreeting(
        buildGreeting(
          revised.projectName || projectName,
          buildReviewUrl(revised),
        ),
      )
      setExportMenuOpen(false)
      setExportError('')
      if (captchaRequired) resetCaptcha()
    } catch (requestError) {
      setReviseError(
        requestError?.message || 'Could not create a new review link. Please try again.',
      )
      if (captchaRequired) resetCaptcha()
    } finally {
      setRevising(false)
    }
  }

  async function handleCreateApprovalRequest() {
    if (creating || loading) return
    if (captchaRequired && !captchaToken) {
      setError('Complete the security check before requesting final approval.')
      return
    }
    setCreating(true)
    setError('')
    try {
      const created = await createClientReviewLink({
        sessionId,
        projectName,
        analysis,
        captchaToken: captchaRequired ? captchaToken : undefined,
      })
      setReview(created)
      onReviewChangeRef.current?.(created)
      setGreeting(
        buildGreeting(created.projectName || projectName, buildReviewUrl(created)),
      )
      if (captchaRequired) resetCaptcha()
    } catch (requestError) {
      setError(
        requestError?.message ||
          'Could not create a final approval link. Please try again.',
      )
      if (captchaRequired) resetCaptcha()
    } finally {
      setCreating(false)
    }
  }

  async function handleCancelRequest() {
    if (!review?.token || cancelling) return
    setCancelling(true)
    setCancelError('')
    try {
      const cancelled = await cancelClientReviewLink(review.token)
      setReview(cancelled)
      onReviewChangeRef.current?.(cancelled)
      setExportMenuOpen(false)
      setExportError('')
    } catch (requestError) {
      setCancelError(
        requestError?.message || 'Could not cancel this approval request. Please try again.',
      )
    } finally {
      setCancelling(false)
    }
  }

  async function handleNotifyChange(event) {
    const nextValue = event.target.checked
    if (!isSignedIn || !review?.token || notifySaving) return
    const previousValue = review.notifyOnResponse
    setReview((current) => (current ? { ...current, notifyOnResponse: nextValue } : current))
    setNotifySaving(true)
    setNotifyError('')
    try {
      const updated = await updateClientReviewNotification(review.token, nextValue)
      setReview(updated)
      onReviewChangeRef.current?.(updated)
    } catch (requestError) {
      setReview((current) =>
        current ? { ...current, notifyOnResponse: previousValue } : current,
      )
      setNotifyError(
        requestError?.message || 'Could not save the email notification setting.',
      )
    } finally {
      setNotifySaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] overflow-y-auto bg-navy-deep/45 px-4 py-8 backdrop-blur-sm sm:flex sm:items-center sm:justify-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-review-title"
        className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-line bg-surface shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line bg-soft/65 px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-tint text-teal">
              <Sparkle size={20} weight="fill" />
            </span>
            <div>
              <h2
                id="share-review-title"
                className="font-display text-[22px] font-semibold leading-tight text-strong"
              >
                Request final approval
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-muted">
                Send one link for final scope approval, changes, or rejection.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close final approval dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-strong"
          >
            <X size={17} weight="bold" />
          </button>
        </div>

        <div className="max-h-[calc(100vh-10rem)] overflow-y-auto p-5 sm:p-6">
          {loading && (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper/70 p-4 text-sm font-semibold text-muted">
              <ArrowClockwise size={18} weight="bold" className="animate-spin text-teal" />
              Preparing your final approval link…
            </div>
          )}

          {error && !loading && (
            <div className="rounded-2xl border border-missing/20 bg-missing-bg p-4">
              <p className="text-sm font-semibold leading-6 text-missing">{error}</p>
              <button
                type="button"
                onClick={() => setRetryNonce((value) => value + 1)}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-primary-hover"
              >
                <ArrowClockwise size={14} weight="bold" />
                Try again
              </button>
            </div>
          )}

          {!review && !loading && !error && (
            <div className="rounded-2xl border border-teal/20 bg-teal-tint p-4 sm:p-5">
              {captchaRequired && (
                <CaptchaWidget
                  action="request_approval"
                  resetKey={captchaResetKey}
                  onTokenChange={(token) => {
                    setCaptchaToken(token)
                    if (token && error) setError('')
                  }}
                />
              )}
              <button
                type="button"
                disabled={creating || (captchaRequired && (!captchaToken || Boolean(captchaConfigError)))}
                onClick={handleCreateApprovalRequest}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowClockwise
                  size={14}
                  weight="bold"
                  className={creating ? 'animate-spin' : ''}
                />
                {creating ? 'Creating approval link…' : 'Create final approval link'}
              </button>
            </div>
          )}

          {review && !loading && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-teal/20 bg-teal-tint p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-teal">
                    <LinkSimple size={16} weight="bold" />
                    Final approval link
                  </p>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusTone(review.status)}`}
                  >
                    {statusLabel(review.status)}
                  </span>
                </div>

                <p className="mt-3 break-all rounded-xl border border-line bg-surface px-3.5 py-3 text-sm font-semibold leading-6 text-strong">
                  {shareUrl}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!canCopy}
                    onClick={() => copyText('link', shareUrl)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {copiedTarget === 'link' ? (
                      <Check size={14} weight="bold" />
                    ) : (
                      <Copy size={14} weight="bold" />
                    )}
                    {copiedTarget === 'link' ? 'Approval link copied' : 'Copy approval link'}
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-bold text-strong transition hover:border-teal/50 hover:text-teal"
                  >
                    <ArrowSquareOut size={14} weight="bold" />
                    Open final approval view
                  </a>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="client-share-greeting"
                    className="text-xs font-bold uppercase tracking-[0.13em] text-muted"
                  >
                    Greeting
                  </label>
                  <span className="text-[11px] font-medium text-muted">
                    {greeting.length.toLocaleString()} characters
                  </span>
                </div>
                <textarea
                  id="client-share-greeting"
                  value={greeting}
                  maxLength={1600}
                  onChange={(event) => setGreeting(event.target.value)}
                  rows={7}
                  className="mt-2 w-full resize-y rounded-2xl border border-line bg-paper/70 p-3.5 text-sm leading-6 text-ink outline-none transition focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
                />
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!greeting.trim()}
                    onClick={() => copyText('greeting', greeting)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-bold text-strong transition hover:border-teal/50 hover:text-teal disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {copiedTarget === 'greeting' ? (
                      <Check size={14} weight="bold" />
                    ) : (
                      <Copy size={14} weight="bold" />
                    )}
                    {copiedTarget === 'greeting' ? 'Greeting + link copied' : 'Copy greeting + link'}
                  </button>
                  {copyError && (
                    <span className="text-xs font-semibold text-missing">{copyError}</span>
                  )}
                </div>
              </div>

              {submitted ? (
                <div className="space-y-4">
                  <ClientReviewSummary review={review} />

                  {review.status === 'approved' && (
                    <div className="rounded-2xl border border-confirmed/25 bg-confirmed-bg/45 p-4">
                      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-confirmed">
                        <ShieldCheck size={16} weight="fill" />
                        Approved snapshot locked
                      </p>
                      <p className="mt-1.5 text-xs leading-5 text-muted">
                        This version is stored as the agreed scope. Export it for your records or
                        share it with your delivery team.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <button
                            type="button"
                            disabled={Boolean(exportingFormat)}
                            onClick={() => setExportMenuOpen((open) => !open)}
                            aria-expanded={exportMenuOpen}
                            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <DownloadSimple size={14} weight="bold" />
                            {exportingFormat
                              ? `Exporting ${exportingFormat.toUpperCase()}…`
                              : 'Export approved brief'}
                            <CaretDown size={12} weight="bold" />
                          </button>
                          {exportMenuOpen && (
                            <div className="absolute left-0 top-[calc(100%+0.45rem)] z-20 w-48 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-xl">
                              {APPROVED_EXPORT_FORMATS.map((item) => (
                                <button
                                  key={item.format}
                                  type="button"
                                  onClick={() => handleExport(item.format)}
                                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold text-strong transition hover:bg-soft hover:text-teal"
                                >
                                  {item.label}
                                  <span className="font-medium text-muted">
                                    {item.extension}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      {exportError && (
                        <p className="mt-2 text-xs font-semibold text-missing">{exportError}</p>
                      )}
                    </div>
                  )}

                  {review.status !== 'approved' && (
                    <div className="rounded-2xl border border-line bg-paper/70 p-4">
                      {captchaRequired && canRevise && (
                        <div className="mb-3 rounded-xl border border-line bg-surface p-3.5">
                          <CaptchaWidget
                            action="request_approval"
                            resetKey={captchaResetKey}
                            className="mt-2"
                            onTokenChange={(token) => {
                              setCaptchaToken(token)
                              if (token && reviseError) setReviseError('')
                            }}
                          />
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.13em] text-muted">
                            Next step
                          </p>
                          <p className="mt-1 text-xs leading-5 text-muted">
                            Update the scope in the workspace, then create a fresh review round for
                            the client.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!canRevise || (captchaRequired && !captchaToken)}
                          onClick={handleRevise}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <ArrowClockwise
                            size={14}
                            weight="bold"
                            className={revising ? 'animate-spin' : ''}
                          />
                          {revising ? 'Creating new link…' : 'Create new review round'}
                        </button>
                      </div>
                      {!scopeChanged && (
                        <p className="mt-2 text-[11px] leading-5 text-muted">
                          Change the project name or scope first so the next round reflects the
                          client’s feedback.
                        </p>
                      )}
                      {reviseError && (
                        <p className="mt-2 text-xs font-semibold text-missing">{reviseError}</p>
                      )}
                    </div>
                  )}

                  {review.status === 'approved' && scopeChanged && (
                    <div className="rounded-2xl border border-unclear/25 bg-unclear-bg/45 p-4">
                      {captchaRequired && canRevise && (
                        <div className="mb-3 rounded-xl border border-line bg-surface p-3.5">
                          <CaptchaWidget
                            action="request_approval"
                            resetKey={captchaResetKey}
                            className="mt-2"
                            onTokenChange={(token) => {
                              setCaptchaToken(token)
                              if (token && reviseError) setReviseError('')
                            }}
                          />
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.13em] text-unclear">
                            Scope changed after approval
                          </p>
                          <p className="mt-1 text-xs leading-5 text-muted">
                            The approved snapshot above stays locked. Create a new review round to
                            ask the client to approve this revision.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!canRevise || (captchaRequired && !captchaToken)}
                          onClick={handleRevise}
                          className="inline-flex items-center gap-1.5 rounded-full border border-unclear/35 bg-surface px-4 py-2.5 text-xs font-bold text-unclear transition hover:border-unclear/60 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <ArrowClockwise
                            size={14}
                            weight="bold"
                            className={revising ? 'animate-spin' : ''}
                          />
                          {revising ? 'Creating new link…' : 'Request re-approval'}
                        </button>
                      </div>
                      {reviseError && (
                        <p className="mt-2 text-xs font-semibold text-missing">{reviseError}</p>
                      )}
                    </div>
                  )}
                </div>
              ) : isCancelled ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-line bg-paper/70 p-4">
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
                      <Prohibit size={16} weight="bold" />
                      Request cancelled
                    </p>
                    <p className="mt-1.5 text-xs leading-5 text-muted">
                      The client can no longer submit a decision through the previous link.
                      Create a new approval request when you are ready to try again.
                    </p>
                    {captchaRequired && canRevise && (
                      <div className="mt-3 rounded-xl border border-line bg-surface p-3.5">
                        <CaptchaWidget
                          action="request_approval"
                          resetKey={captchaResetKey}
                          className="mt-2"
                          onTokenChange={(token) => {
                            setCaptchaToken(token)
                            if (token && reviseError) setReviseError('')
                          }}
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={!canRevise || (captchaRequired && !captchaToken)}
                      onClick={handleRevise}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ArrowClockwise
                        size={14}
                        weight="bold"
                        className={revising ? 'animate-spin' : ''}
                      />
                      {revising ? 'Creating new link…' : 'Create new approval request'}
                    </button>
                    {reviseError && (
                      <p className="mt-2 text-xs font-semibold text-missing">{reviseError}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-line bg-paper/70 p-4">
                  <label
                    className={`flex items-start gap-3 rounded-xl border border-line p-3.5 transition ${
                      isSignedIn
                        ? 'cursor-pointer bg-surface hover:border-teal/40'
                        : 'cursor-not-allowed bg-paper/60 opacity-60'
                    }`}
                    title={
                      isSignedIn
                        ? undefined
                        : 'Sign in to enable email notifications for client responses.'
                    }
                  >
                    <input
                      type="checkbox"
                      checked={isSignedIn && review.notifyOnResponse !== false}
                      onChange={handleNotifyChange}
                      disabled={!isSignedIn || notifySaving}
                      className={`mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-teal-solid)] ${
                        !isSignedIn
                          ? 'cursor-not-allowed'
                          : notifySaving
                            ? 'cursor-wait'
                            : 'cursor-pointer'
                      }`}
                    />
                    <span className="min-w-0">
                      <span
                        className={`flex items-center gap-1.5 text-xs font-bold ${
                          isSignedIn ? 'text-strong' : 'text-muted'
                        }`}
                      >
                        <EnvelopeSimple
                          size={14}
                          weight="bold"
                          className={isSignedIn ? 'text-teal' : 'text-muted'}
                        />
                        Email me when the client responds
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-5 text-muted">
                        {isSignedIn
                          ? 'Get notified when they approve, request changes, or reject this scope.'
                          : 'Sign in to get notified when they approve, request changes, or reject this scope.'}
                      </span>
                      {notifyError && (
                        <span className="mt-1 block text-[11px] font-semibold text-missing">
                          {notifyError}
                        </span>
                      )}
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs leading-5 text-muted">
                      No response yet. The status refreshes automatically as soon as the client
                      responds; the link stays active until they submit.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <HoldToDeleteButton
                        onConfirm={handleCancelRequest}
                        disabled={cancelling}
                        label={cancelling ? 'Cancelling…' : 'Hold to cancel request'}
                        holdingLabel="Keep holding to cancel…"
                        icon={Prohibit}
                        tone="amber"
                        title="Press and hold to cancel this approval request"
                        className="px-3.5 py-2"
                      />
                    </div>
                  </div>
                  {cancelError && (
                    <p className="text-xs font-semibold text-missing">{cancelError}</p>
                  )}
                </div>
              )}

              {Array.isArray(review.history) && review.history.length > 0 && (
                <div className="rounded-2xl border border-line bg-paper/70 p-4">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
                    <ShieldCheck size={15} weight="bold" className="text-teal" />
                    Previous review rounds · {review.history.length}
                  </p>
                  <ul className="mt-3 space-y-2">
                    {review.history.map((entry, index) => (
                      <li
                        key={`${entry.submittedAt || 'round'}-${index}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2.5"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-bold text-strong">
                            {entry.projectName || 'Project scope'}
                          </span>
                          {entry.submittedAt && (
                            <span className="mt-0.5 block text-[11px] text-muted">
                              {formatHistoryDate(entry.submittedAt)}
                            </span>
                          )}
                        </span>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusTone(entry.status)}`}
                        >
                          {statusLabel(entry.status)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
