import { useEffect, useState } from 'react'
import {
  ArrowClockwise,
  ArrowSquareOut,
  Check,
  Copy,
  LinkSimple,
  Sparkle,
  X,
} from '@phosphor-icons/react'
import { createClientReviewLink, getClientReviewLink } from '../api'
import { writeClipboardText } from '../clipboard'
import { ClientReviewSummary } from './ClientReviewSummary'

function buildGreeting(projectName, url) {
  const name = String(projectName || '').trim() || 'this project'
  return `Hi,

I’ve turned our conversation about ${name} into a short project brief. Please review the questions, confirm the scope, and sign off here:

${url}

Thank you!`
}

function statusLabel(status) {
  if (status === 'approved') return 'Approved'
  if (status === 'changes_requested') return 'Changes requested'
  return 'Waiting for client'
}

function statusTone(status) {
  if (status === 'approved') return 'border-confirmed/25 bg-confirmed-bg text-confirmed'
  if (status === 'changes_requested') return 'border-unclear/25 bg-unclear-bg text-unclear'
  return 'border-line bg-soft text-muted'
}

export default function ShareReviewDialog({
  open,
  onClose,
  sessionId,
  projectName,
  analysis,
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [review, setReview] = useState(null)
  const [greeting, setGreeting] = useState('')
  const [copiedTarget, setCopiedTarget] = useState(null)
  const [copyError, setCopyError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')

  useEffect(() => {
    if (!open) return undefined
    let active = true
    setLoading(true)
    setError('')
    setCopyError('')
    setRefreshError('')
    setCopiedTarget(null)
    setReview(null)

    createClientReviewLink({ sessionId, projectName, analysis })
      .then((created) => {
        if (!active) return
        setReview(created)
        setGreeting(
          buildGreeting(
            created.projectName || projectName,
            `${window.location.origin}${created.path}`,
          ),
        )
      })
      .catch((requestError) => {
        if (!active) return
        setError(
          requestError?.message ||
            'Could not create a client review link. Please try again.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [open, sessionId])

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

  if (!open) return null

  const shareUrl = review ? `${window.location.origin}${review.path}` : ''
  const submitted = Boolean(review && review.status !== 'pending')
  const canCopy = Boolean(shareUrl)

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

  async function refreshStatus() {
    if (!review?.token || refreshing) return
    setRefreshing(true)
    setRefreshError('')
    try {
      const latest = await getClientReviewLink(review.token)
      setReview(latest)
    } catch (requestError) {
      setRefreshError(
        requestError?.message || 'Could not check for a client response. Please try again.',
      )
    } finally {
      setRefreshing(false)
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
                Share with your client
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-muted">
                Send one link for questions, scope confirmation, and sign-off.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-strong"
          >
            <X size={17} weight="bold" />
          </button>
        </div>

        <div className="max-h-[calc(100vh-10rem)] overflow-y-auto p-5 sm:p-6">
          {loading && (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper/70 p-4 text-sm font-semibold text-muted">
              <ArrowClockwise size={18} weight="bold" className="animate-spin text-teal" />
              Preparing your client review link…
            </div>
          )}

          {error && !loading && (
            <div className="rounded-2xl border border-missing/20 bg-missing-bg p-4">
              <p className="text-sm font-semibold leading-6 text-missing">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setReview(null)
                  setError('')
                  setLoading(true)
                  createClientReviewLink({ sessionId, projectName, analysis })
                    .then((created) => {
                      setReview(created)
                      setGreeting(
                        buildGreeting(
                          created.projectName || projectName,
                          `${window.location.origin}${created.path}`,
                        ),
                      )
                    })
                    .catch((requestError) => {
                      setError(
                        requestError?.message ||
                          'Could not create a client review link. Please try again.',
                      )
                    })
                    .finally(() => setLoading(false))
                }}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-primary-hover"
              >
                <ArrowClockwise size={14} weight="bold" />
                Try again
              </button>
            </div>
          )}

          {review && !loading && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-teal/20 bg-teal-tint p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-teal">
                    <LinkSimple size={16} weight="bold" />
                    Client review link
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
                    {copiedTarget === 'link' ? 'Link copied' : 'Copy link'}
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-bold text-strong transition hover:border-teal/50 hover:text-teal"
                  >
                    <ArrowSquareOut size={14} weight="bold" />
                    Open client view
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
                <ClientReviewSummary review={review} />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper/70 px-4 py-3">
                  <p className="text-xs leading-5 text-muted">
                    No response yet. The link stays active until the client submits.
                  </p>
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={refreshStatus}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[11px] font-bold text-strong transition hover:border-teal/50 hover:text-teal disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <ArrowClockwise
                      size={13}
                      weight="bold"
                      className={refreshing ? 'animate-spin' : ''}
                    />
                    {refreshing ? 'Checking…' : 'Check for response'}
                  </button>
                  {refreshError && (
                    <p className="w-full text-xs font-semibold text-missing">{refreshError}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
