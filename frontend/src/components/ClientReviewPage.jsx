import { useEffect, useMemo, useState } from 'react'
import {
  ArrowClockwise,
  Check,
  CheckCircle,
  Clock,
  FileText,
  ListChecks,
  LockKey,
  Prohibit,
  Quotes,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react'
import { getClientReviewLink, submitClientReview } from '../api'
import { MAX_CLIENT_NOTE_CHARS } from '../constants'
import { getDraftBriefRows, isPendingValue } from '../draftBrief'
import { ClientReviewSummary } from './ClientReviewSummary'

const DECISIONS = [
  {
    value: 'approved',
    label: 'Approve',
    description: 'The final scope is correct and work can proceed.',
    icon: CheckCircle,
    selected: 'border-confirmed/45 bg-confirmed-bg/55',
    hover: 'hover:border-confirmed/30',
    accent: 'accent-[var(--color-confirmed)]',
    iconTone: 'text-confirmed',
  },
  {
    value: 'changes_requested',
    label: 'Request changes',
    description: 'Some details need correction before approval.',
    icon: WarningCircle,
    selected: 'border-unclear/45 bg-unclear-bg/55',
    hover: 'hover:border-unclear/30',
    accent: 'accent-[var(--color-unclear)]',
    iconTone: 'text-unclear',
  },
  {
    value: 'rejected',
    label: 'Reject',
    description: 'The scope is not approved and should not proceed.',
    icon: Prohibit,
    selected: 'border-missing/45 bg-missing-bg/55',
    hover: 'hover:border-missing/30',
    accent: 'accent-[var(--color-missing)]',
    iconTone: 'text-missing',
  },
]

const DECISION_VALUES = new Set(DECISIONS.map((item) => item.value))

function getStatusMeta(status) {
  if (status === 'approved') {
    return {
      label: 'Approved',
      tone: 'border-confirmed/25 bg-confirmed-bg text-confirmed',
      icon: CheckCircle,
      iconTone: 'text-confirmed',
    }
  }
  if (status === 'rejected') {
    return {
      label: 'Rejected',
      tone: 'border-missing/25 bg-missing-bg text-missing',
      icon: Prohibit,
      iconTone: 'text-missing',
    }
  }
  if (status === 'cancelled') {
    return {
      label: 'Request cancelled',
      tone: 'border-line bg-soft text-muted',
      icon: Prohibit,
      iconTone: 'text-muted',
    }
  }
  return {
    label: 'Changes requested',
    tone: 'border-unclear/25 bg-unclear-bg text-unclear',
    icon: WarningCircle,
    iconTone: 'text-unclear',
  }
}

function draftKey(token) {
  return `briefready_client_review_${token}`
}

function readReviewDraft(token) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(draftKey(token)) || 'null')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeReviewDraft(token, value) {
  try {
    window.localStorage.setItem(draftKey(token), JSON.stringify(value))
  } catch {
    // Draft persistence is a convenience; the form still works without storage.
  }
}

function clearReviewDraft(token) {
  try {
    window.localStorage.removeItem(draftKey(token))
  } catch {
    // Ignore storage failures when clearing a submitted draft.
  }
}

function formatSubmittedAt(isoDate) {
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

function ReviewBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="paper-grid absolute inset-x-0 top-0 h-[380px] opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="absolute -right-32 top-24 h-[420px] w-[420px] rounded-full bg-glow-teal opacity-55 blur-3xl" />
      <div className="absolute -left-24 top-64 h-[300px] w-[300px] rounded-full bg-glow-amber opacity-45 blur-3xl" />
    </div>
  )
}

function ReviewShell({ children }) {
  return (
    <section className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
      <ReviewBackdrop />
      <div className="relative mx-auto max-w-4xl px-5 sm:px-8">{children}</div>
    </section>
  )
}

export default function ClientReviewPage({ token }) {
  const [initialDraft] = useState(() => readReviewDraft(token))
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [scopeConfirmed, setScopeConfirmed] = useState(Boolean(initialDraft.scopeConfirmed))
  const [decision, setDecision] = useState(
    DECISION_VALUES.has(initialDraft.decision) ? initialDraft.decision : 'approved',
  )
  const [clientName, setClientName] = useState(
    typeof initialDraft.clientName === 'string' ? initialDraft.clientName : '',
  )
  const [clientCompany, setClientCompany] = useState(
    typeof initialDraft.clientCompany === 'string' ? initialDraft.clientCompany : '',
  )
  const [message, setMessage] = useState(
    typeof initialDraft.message === 'string' ? initialDraft.message : '',
  )
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getClientReviewLink(token)
      .then((loaded) => {
        if (!active) return
        setReview(loaded)
        if (loaded.status !== 'pending') clearReviewDraft(token)
      })
      .catch((requestError) => {
        if (!active) return
        setError(
          requestError?.status === 404
            ? 'This final approval link is invalid or no longer available.'
            : requestError?.message || 'Could not load this final approval. Please try again.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    const previousTitle = document.title
    const projectName = review?.projectName || 'Client review'
    document.title = `${projectName} · Final approval · BriefReady`
    let robots = document.querySelector('meta[name="robots"]')
    const createdRobots = !robots
    if (!robots) {
      robots = document.createElement('meta')
      robots.setAttribute('name', 'robots')
      document.head.appendChild(robots)
    }
    const previousRobots = robots.getAttribute('content')
    robots.setAttribute('content', 'noindex, nofollow')
    return () => {
      document.title = previousTitle
      if (createdRobots) robots.remove()
      else if (previousRobots === null) robots.removeAttribute('content')
      else robots.setAttribute('content', previousRobots)
    }
  }, [review?.projectName])

  useEffect(() => {
    if (!review || review.status !== 'pending') return
    writeReviewDraft(token, {
      scopeConfirmed,
      decision,
      clientName,
      clientCompany,
      message,
    })
  }, [token, review, scopeConfirmed, decision, clientName, clientCompany, message])

  const analysis = review?.analysis && typeof review.analysis === 'object' ? review.analysis : {}
  const unclear = useMemo(
    () => (Array.isArray(analysis.unclear_items) ? analysis.unclear_items : []),
    [analysis],
  )
  const missing = useMemo(
    () =>
      Array.isArray(analysis.missing_decisions_and_doubts)
        ? analysis.missing_decisions_and_doubts
        : [],
    [analysis],
  )
  const checklist = useMemo(
    () =>
      (Array.isArray(analysis.deliverables_checklist)
        ? analysis.deliverables_checklist
        : []
      ).filter((item) => String(item?.item || '').trim()),
    [analysis],
  )
  const draftRows = useMemo(() => getDraftBriefRows(analysis.draft_brief), [analysis])
  const projectName =
    review?.projectName ||
    analysis.project_name ||
    analysis.project_type_detected ||
    'Client review'

  const summaryText = (() => {
    const goal = analysis.draft_brief?.project_goal
    if (goal && !isPendingValue(goal)) return String(goal).trim()
    const projectType = analysis.project_type_detected
    if (projectType && !isPendingValue(projectType)) return String(projectType).trim()
    return 'The project owner has shared this final scope for your approval.'
  })()

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitError('')
    if (!clientName.trim()) {
      setSubmitError('Enter your name to sign off.')
      return
    }
    if (decision === 'approved' && !scopeConfirmed) {
      setSubmitError('Confirm that the final scope is correct before approving it.')
      return
    }
    if (decision !== 'approved' && !message.trim()) {
      setSubmitError(
        decision === 'rejected'
          ? 'Tell the project owner why you are rejecting this scope.'
          : 'Tell the project owner what needs to change.',
      )
      return
    }

    setSubmitting(true)
    try {
      const updated = await submitClientReview(token, {
        decision,
        scopeConfirmed: decision === 'approved' ? scopeConfirmed : false,
        scopeChanges: '',
        message: message.trim(),
        clientName: clientName.trim(),
        clientCompany: clientCompany.trim(),
      })
      clearReviewDraft(token)
      setReview(updated)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (requestError) {
      if (requestError?.status === 409) {
        try {
          const latest = await getClientReviewLink(token)
          clearReviewDraft(token)
          setReview(latest)
          window.scrollTo({ top: 0, behavior: 'smooth' })
          return
        } catch {
          // Fall through to the visible error below.
        }
      }
      setSubmitError(
        requestError?.message || 'Could not send your decision. Please check and try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <ReviewShell>
        <div className="rounded-[28px] border border-line bg-surface p-8 text-center soft-shadow sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal/10 text-teal">
            <ArrowClockwise size={22} weight="bold" className="animate-spin" />
          </span>
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-[-0.025em] text-strong sm:text-4xl">
            Opening your final review…
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            Loading the final project scope and deliverables for approval.
          </p>
        </div>
      </ReviewShell>
    )
  }

  if (error || !review) {
    return (
      <ReviewShell>
        <div className="rounded-[28px] border border-line bg-surface p-8 text-center soft-shadow sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-missing-bg text-missing">
            <WarningCircle size={24} weight="duotone" />
          </span>
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-[-0.025em] text-strong sm:text-4xl">
            This review could not be opened.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            {error || 'The final approval link is invalid or no longer available.'}
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            Ask the project owner to share a fresh link.
          </p>
        </div>
      </ReviewShell>
    )
  }

  if (review.status !== 'pending') {
    const meta = getStatusMeta(review.status)
    const StatusIcon = meta.icon
    return (
      <ReviewShell>
        <div className="space-y-5">
          <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow sm:p-8">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.13em] ${meta.tone}`}
            >
              <StatusIcon size={14} weight="fill" />
              {meta.label}
            </span>
            <h1 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-[-0.025em] text-strong sm:text-4xl">
              {review.status === 'cancelled'
                ? 'This approval request was cancelled.'
                : `Thank you, ${review.response?.clientName || 'there'}.`}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
              {review.status === 'cancelled' ? (
                <>
                  The project owner cancelled this final approval request for{' '}
                  <span className="font-semibold text-strong">{projectName}</span>. Ask them to
                  send a fresh link when you are ready to review again.
                </>
              ) : (
                <>
                  Your decision for{' '}
                  <span className="font-semibold text-strong">{projectName}</span> has been
                  recorded for the project owner.
                  {review.submittedAt
                    ? ` Submitted ${formatSubmittedAt(review.submittedAt)}.`
                    : ''}
                </>
              )}
            </p>
            {review.status !== 'cancelled' && (
              <ClientReviewSummary review={review} className="mt-6" />
            )}
          </div>
        </div>
      </ReviewShell>
    )
  }

  const noteLabel =
    decision === 'approved'
      ? 'Note to the project owner (optional)'
      : decision === 'rejected'
        ? 'Why are you rejecting this scope?'
        : 'What needs to change?'
  const notePlaceholder =
    decision === 'approved'
      ? 'Anything else the project owner should know?'
      : decision === 'rejected'
        ? 'Explain what is wrong with the scope or why it should not proceed…'
        : 'Tell the project owner what is missing, incorrect, or needs clarification…'
  const submitLabel =
    decision === 'approved'
      ? 'Approve scope'
      : decision === 'rejected'
        ? 'Reject scope'
        : 'Send change request'

  return (
    <ReviewShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-surface/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal shadow-sm backdrop-blur">
            <Sparkle size={13} weight="fill" />
            Final client review
          </span>
          <h1 className="mt-4 font-display text-[38px] font-semibold leading-[1.06] tracking-[-0.03em] text-strong sm:text-[48px]">
            {projectName}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-[15px]">
            Review the final scope below. Approve it to move forward, request changes, or reject it.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-muted">
          <span className="h-2 w-2 rounded-full bg-unclear" />
          Awaiting your decision
        </span>
      </div>

      <div className="mt-5 overflow-hidden rounded-[28px] border border-line bg-surface soft-shadow">
        <div className="border-b border-line bg-soft/55 px-5 py-4 sm:px-6">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.13em] text-teal">
            <FileText size={15} weight="duotone" />
            Project overview
          </p>
          <p className="mt-1.5 text-sm leading-6 text-muted">{summaryText}</p>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-[26px] font-semibold leading-tight text-strong">
                  Final scope
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted">
                  This is the brief and deliverables the project owner is asking you to approve.
                </p>
              </div>
              <span className="rounded-full bg-soft px-3 py-1.5 text-xs font-bold text-muted">
                {unclear.length + missing.length} open item
                {unclear.length + missing.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {draftRows.map((row) => (
                <div
                  key={row.label}
                  className={`rounded-xl border px-4 py-3 ${
                    row.pending
                      ? 'border-unclear/20 bg-unclear-bg/45'
                      : 'border-line bg-paper/60'
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                    {row.label}
                  </p>
                  <p
                    className={`mt-1 text-sm leading-6 ${
                      row.pending ? 'font-semibold text-unclear' : 'font-medium text-ink'
                    }`}
                  >
                    {row.value}
                    {row.pending && (
                      <span className="ml-2 rounded-full bg-unclear-bg px-2 py-0.5 text-[10px] font-bold text-unclear">
                        To be confirmed
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 font-display text-[22px] font-semibold leading-tight text-strong">
              <ListChecks size={20} className="text-teal" weight="duotone" />
              Deliverables checklist
            </h3>
            {checklist.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {checklist.map((item, index) => {
                  const pending = String(item.status || '').trim().toLowerCase() !== 'confirmed'
                  return (
                    <li
                      key={`${item.item}-${index}`}
                      className="flex items-start gap-3 rounded-xl border border-line bg-paper/60 px-4 py-3 text-sm leading-6 text-ink"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          pending
                            ? 'border-dashed border-unclear/60 bg-unclear-bg text-unclear'
                            : 'border-confirmed bg-confirmed-bg text-confirmed'
                        }`}
                      >
                        {pending ? '?' : <Check size={12} weight="bold" />}
                      </span>
                      <span>
                        {item.item}
                        {pending && (
                          <span className="ml-2 whitespace-nowrap text-[11px] font-semibold text-unclear">
                            [To be confirmed]
                          </span>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl border border-line bg-paper/60 px-4 py-3 text-sm leading-6 text-muted">
                No deliverables have been listed yet.
              </p>
            )}
          </div>

          {(unclear.length > 0 || missing.length > 0) && (
            <div className="rounded-2xl border border-unclear/20 bg-unclear-bg/45 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-unclear">
                <Quotes size={15} weight="duotone" />
                Still to confirm · {unclear.length + missing.length}
              </p>
              <ul className="mt-3 space-y-2">
                {unclear.map((item, index) => (
                  <li
                    key={`unclear-${item.vague_phrase}-${index}`}
                    className="rounded-xl bg-surface/75 px-3 py-2.5"
                  >
                    <p className="text-sm font-semibold text-strong">
                      “{item.vague_phrase}”
                    </p>
                    <p className="mt-1 text-xs leading-5 text-unclear">{item.why_unclear}</p>
                  </li>
                ))}
                {missing.map((item, index) => (
                  <li
                    key={`missing-${item.category}-${item.topic}-${index}`}
                    className="rounded-xl bg-surface/75 px-3 py-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-missing/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-missing">
                        {item.category}
                      </span>
                      <span className="text-sm font-semibold text-strong">{item.topic}</span>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-ink/75">{item.why_it_matters}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleSubmit} className="border-t border-line pt-6">
            <div>
              <h2 className="font-display text-[26px] font-semibold leading-tight text-strong">
                Your decision
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Approve the final scope, request changes, or reject it. This decision is final once
                sent.
              </p>
            </div>

            <fieldset className="mt-5">
              <legend className="sr-only">Choose a decision</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {DECISIONS.map((option) => {
                  const Icon = option.icon
                  const selected = decision === option.value
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                        selected
                          ? option.selected
                          : `border-line bg-paper/60 ${option.hover}`
                      }`}
                    >
                      <input
                        type="radio"
                        name="client-decision"
                        value={option.value}
                        checked={selected}
                        onChange={(event) => {
                          setDecision(event.target.value)
                          setSubmitError('')
                        }}
                        className={`mt-1 h-4 w-4 shrink-0 ${option.accent}`}
                      />
                      <span>
                        <span className="flex items-center gap-1.5 text-sm font-bold text-strong">
                          <Icon size={16} weight="fill" className={option.iconTone} />
                          {option.label}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-muted">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            {decision === 'approved' && (
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-confirmed/25 bg-confirmed-bg/45 p-4 transition hover:border-confirmed/40">
                <input
                  type="checkbox"
                  checked={scopeConfirmed}
                  onChange={(event) => {
                    setScopeConfirmed(event.target.checked)
                    setSubmitError('')
                  }}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-confirmed)]"
                />
                <span>
                  <span className="block text-sm font-bold text-strong">
                    I confirm this final scope is correct
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted">
                    Approving locks this version of the brief as the agreed scope.
                  </span>
                </span>
              </label>
            )}

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="client-name"
                  className="text-xs font-bold uppercase tracking-[0.13em] text-muted"
                >
                  Your name <span className="text-missing">*</span>
                </label>
                <input
                  id="client-name"
                  type="text"
                  required
                  maxLength={120}
                  value={clientName}
                  onChange={(event) => {
                    setClientName(event.target.value)
                    if (submitError) setSubmitError('')
                  }}
                  placeholder="Your full name"
                  className="mt-2 w-full rounded-xl border border-line bg-paper/70 px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
                />
              </div>
              <div>
                <label
                  htmlFor="client-company"
                  className="text-xs font-bold uppercase tracking-[0.13em] text-muted"
                >
                  Company <span className="font-medium normal-case">(optional)</span>
                </label>
                <input
                  id="client-company"
                  type="text"
                  maxLength={120}
                  value={clientCompany}
                  onChange={(event) => setClientCompany(event.target.value)}
                  placeholder="Company or team"
                  className="mt-2 w-full rounded-xl border border-line bg-paper/70 px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="client-message"
                className="text-xs font-bold uppercase tracking-[0.13em] text-muted"
              >
                {noteLabel}
              </label>
              <textarea
                id="client-message"
                value={message}
                maxLength={MAX_CLIENT_NOTE_CHARS}
                onChange={(event) => {
                  setMessage(event.target.value)
                  if (submitError) setSubmitError('')
                }}
                rows={4}
                placeholder={notePlaceholder}
                className="mt-2 w-full resize-y rounded-2xl border border-line bg-paper/70 p-3.5 text-sm leading-6 text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
              />
            </div>

            {submitError && (
              <p
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing"
              >
                <WarningCircle size={16} className="mt-0.5 shrink-0" />
                {submitError}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <p className="flex max-w-md items-start gap-2 text-xs leading-5 text-muted">
                <LockKey size={15} className="mt-0.5 shrink-0 text-teal" />
                Your response is recorded once and sent to the project owner.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <ArrowClockwise size={16} weight="bold" className="animate-spin" />
                ) : decision === 'approved' ? (
                  <CheckCircle size={16} weight="fill" />
                ) : decision === 'rejected' ? (
                  <Prohibit size={16} weight="bold" />
                ) : (
                  <WarningCircle size={16} weight="fill" />
                )}
                {submitting ? 'Sending your decision…' : submitLabel}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ReviewShell>
  )
}
