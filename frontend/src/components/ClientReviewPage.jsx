import { useEffect, useMemo, useState } from 'react'
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  FileText,
  ListChecks,
  LockKey,
  Quotes,
  ShieldCheck,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react'
import { getClientReviewLink, submitClientReview } from '../api'
import { MAX_CLIENT_ANSWER_CHARS, MAX_CLIENT_NOTE_CHARS } from '../constants'
import { priorityStyles } from '../data/samples'
import { getDraftBriefRows, isPendingValue } from '../draftBrief'
import { ClientReviewSummary } from './ClientReviewSummary'

const STEPS = [
  { id: 'questions', label: 'Answer questions' },
  { id: 'scope', label: 'Confirm the scope' },
  { id: 'signoff', label: 'Sign off' },
]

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
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState(() => {
    const value = initialDraft.answers
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  })
  const [scopeConfirmed, setScopeConfirmed] = useState(Boolean(initialDraft.scopeConfirmed))
  const [scopeChanges, setScopeChanges] = useState(
    typeof initialDraft.scopeChanges === 'string' ? initialDraft.scopeChanges : '',
  )
  const [decision, setDecision] = useState(
    initialDraft.decision === 'changes_requested' ? 'changes_requested' : 'approved',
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
            ? 'This client review link is invalid or no longer available.'
            : requestError?.message || 'Could not load this client review. Please try again.',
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
    document.title = `${projectName} · Client review · BriefReady`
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
      answers,
      scopeConfirmed,
      scopeChanges,
      decision,
      clientName,
      clientCompany,
      message,
    })
  }, [
    token,
    review,
    answers,
    scopeConfirmed,
    scopeChanges,
    decision,
    clientName,
    clientCompany,
    message,
  ])

  const analysis = review?.analysis && typeof review.analysis === 'object' ? review.analysis : {}
  const questions = useMemo(
    () => (Array.isArray(analysis.client_questions) ? analysis.client_questions : []),
    [analysis],
  )
  const confirmed = useMemo(
    () => (Array.isArray(analysis.confirmed_requirements) ? analysis.confirmed_requirements : []),
    [analysis],
  )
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
  const draftRows = useMemo(() => getDraftBriefRows(analysis.draft_brief), [analysis])
  const projectName =
    review?.projectName ||
    analysis.project_name ||
    analysis.project_type_detected ||
    'Client review'

  const answeredCount = questions.reduce(
    (count, _question, index) => count + (String(answers[index] || '').trim() ? 1 : 0),
    0,
  )

  const summaryText = (() => {
    const goal = analysis.draft_brief?.project_goal
    if (goal && !isPendingValue(goal)) return String(goal).trim()
    const projectType = analysis.project_type_detected
    if (projectType && !isPendingValue(projectType)) return String(projectType).trim()
    return 'The project owner has shared this scope for your review.'
  })()

  function goToStep(nextStep) {
    setStep(nextStep)
    setSubmitError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function updateAnswer(index, value) {
    setAnswers((current) => ({ ...current, [index]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitError('')
    if (!clientName.trim()) {
      setSubmitError('Enter your name to sign off.')
      return
    }
    if (decision === 'approved' && !scopeConfirmed) {
      setSubmitError(
        'Confirm the scope before approving, or choose “Request changes” and add a note.',
      )
      return
    }

    setSubmitting(true)
    try {
      const updated = await submitClientReview(token, {
        answers: questions
          .map((_, index) => ({ index, answer: String(answers[index] || '').trim() }))
          .filter((item) => item.answer),
        scopeConfirmed,
        scopeChanges: scopeChanges.trim(),
        decision,
        clientName: clientName.trim(),
        clientCompany: clientCompany.trim(),
        message: message.trim(),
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
        requestError?.message || 'Could not send your review. Please check and try again.',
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
            Opening your client review…
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            Loading the project scope and open questions.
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
            {error || 'The client review link is invalid or no longer available.'}
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            Ask the project owner to share a fresh link.
          </p>
        </div>
      </ReviewShell>
    )
  }

  if (review.status !== 'pending') {
    const approved = review.status === 'approved'
    return (
      <ReviewShell>
        <div className="space-y-5">
          <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow sm:p-8">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.13em] ${
                approved
                  ? 'border-confirmed/25 bg-confirmed-bg text-confirmed'
                  : 'border-unclear/25 bg-unclear-bg text-unclear'
              }`}
            >
              {approved ? (
                <CheckCircle size={14} weight="fill" />
              ) : (
                <WarningCircle size={14} weight="fill" />
              )}
              {approved ? 'Approved' : 'Changes requested'}
            </span>
            <h1 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-[-0.025em] text-strong sm:text-4xl">
              Thank you, {review.response?.clientName || 'there'}.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
              Your review for <span className="font-semibold text-strong">{projectName}</span> has
              been sent to the project owner.
              {review.submittedAt ? ` Submitted ${formatSubmittedAt(review.submittedAt)}.` : ''}
            </p>
            <ClientReviewSummary review={review} className="mt-6" />
          </div>
        </div>
      </ReviewShell>
    )
  }

  const statusLabel = 'Awaiting your review'

  return (
    <ReviewShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-surface/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal shadow-sm backdrop-blur">
            <Sparkle size={13} weight="fill" />
            Client review
          </span>
          <h1 className="mt-4 font-display text-[38px] font-semibold leading-[1.06] tracking-[-0.03em] text-strong sm:text-[48px]">
            {projectName}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-[15px]">
            Review what we understood, answer the open questions, and confirm the scope when you are
            ready.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-muted">
          <span className="h-2 w-2 rounded-full bg-unclear" />
          {statusLabel}
        </span>
      </div>

      <div className="mt-6 grid gap-2 sm:grid-cols-3">
        {STEPS.map((item, index) => {
          const active = step === index
          const complete = index < step
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => goToStep(index)}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                active
                  ? 'border-teal/45 bg-teal-tint text-strong shadow-sm'
                  : 'border-line bg-surface/85 text-muted hover:border-teal/35 hover:text-strong'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  complete
                    ? 'bg-confirmed-bg text-confirmed'
                    : active
                      ? 'bg-teal-solid text-white'
                      : 'bg-soft text-muted'
                }`}
              >
                {complete ? <Check size={14} weight="bold" /> : index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                  Step {index + 1}
                </span>
                <span className="block truncate text-sm font-bold">{item.label}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-5 overflow-hidden rounded-[28px] border border-line bg-surface soft-shadow">
        <div className="border-b border-line bg-soft/55 px-5 py-4 sm:px-6">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.13em] text-teal">
            <FileText size={15} weight="duotone" />
            Project overview
          </p>
          <p className="mt-1.5 text-sm leading-6 text-muted">{summaryText}</p>
        </div>

        {step === 0 && (
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-[26px] font-semibold leading-tight text-strong">
                  A few questions
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Pick an answer or write your own — short is fine.
                </p>
              </div>
              <span className="rounded-full bg-soft px-3 py-1.5 text-xs font-bold text-muted">
                {answeredCount} of {questions.length} answered
              </span>
            </div>

            {questions.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-line bg-paper/70 p-4 text-sm leading-6 text-muted">
                There are no open questions for this review. Continue to confirm the scope.
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {questions.map((question, index) => {
                  const answer = answers[index] || ''
                  return (
                    <article
                      key={`${question.question}-${index}`}
                      className={`rounded-2xl border p-4 transition ${
                        answer.trim()
                          ? 'border-confirmed/25 bg-confirmed-bg/35'
                          : 'border-line bg-paper/60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityStyles[question.priority] || priorityStyles.Medium}`}
                            >
                              {question.priority}
                            </span>
                            {question.resolves && (
                              <span className="text-[11px] font-medium text-muted">
                                Resolves: {question.resolves}
                              </span>
                            )}
                          </div>
                          <label
                            htmlFor={`client-answer-${index}`}
                            className="mt-1.5 block text-sm font-semibold leading-6 text-strong"
                          >
                            {question.question}
                          </label>
                          <textarea
                            id={`client-answer-${index}`}
                            value={answer}
                            maxLength={MAX_CLIENT_ANSWER_CHARS}
                            onChange={(event) => updateAnswer(index, event.target.value)}
                            rows={3}
                            placeholder="Your answer"
                            className="mt-2.5 w-full resize-y rounded-xl border border-line bg-surface p-3.5 text-sm leading-6 text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:ring-2 focus:ring-teal/15"
                          />
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <p className="flex max-w-md items-start gap-2 text-xs leading-5 text-muted">
                <LockKey size={15} className="mt-0.5 shrink-0 text-teal" />
                Your answers are kept on this device until you send them.
              </p>
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
              >
                Next: confirm the scope
                <ArrowRight size={16} weight="bold" />
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="p-5 sm:p-6">
            <div>
              <h2 className="font-display text-[26px] font-semibold leading-tight text-strong">
                Confirm the scope
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Check that the confirmed requirements match what you need, and tell us if anything is
                missing or wrong.
              </p>
            </div>

            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-confirmed/20 bg-confirmed-bg/60 p-4">
                <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-confirmed">
                  <span className="h-2 w-2 rounded-full bg-confirmed" />
                  Confirmed requirements · {confirmed.length}
                </p>
                {confirmed.length > 0 ? (
                  <ul className="space-y-2">
                    {confirmed.map((item, index) => (
                      <li
                        key={`${item.category}-${item.requirement}-${index}`}
                        className="rounded-xl bg-surface/75 px-3 py-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-confirmed/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-confirmed">
                            {item.category}
                          </span>
                          <span className="text-sm font-semibold text-strong">
                            {item.requirement}
                          </span>
                        </div>
                        {item.quote && (
                          <p className="mt-1 text-xs leading-5 text-muted">“{item.quote}”</p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm leading-6 text-muted">
                    No explicit requirements could be confirmed yet.
                  </p>
                )}
              </div>

              {unclear.length > 0 && (
                <div className="rounded-2xl border border-unclear/20 bg-unclear-bg/65 p-4">
                  <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-unclear">
                    <span className="h-2 w-2 rounded-full bg-unclear" />
                    Unclear wording · {unclear.length}
                  </p>
                  <ul className="space-y-2">
                    {unclear.map((item, index) => (
                      <li
                        key={`${item.vague_phrase}-${index}`}
                        className="rounded-xl bg-surface/75 px-3 py-2.5"
                      >
                        <p className="text-sm font-semibold text-strong">
                          “{item.vague_phrase}”
                        </p>
                        <p className="mt-1 text-xs leading-5 text-unclear">
                          {item.why_unclear}
                        </p>
                        <p className="mt-1 text-[11px] leading-5 text-muted">
                          <span className="font-semibold text-missing">Risk:</span>{' '}
                          {item.project_specific_risk}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {missing.length > 0 && (
                <div className="rounded-2xl border border-missing/20 bg-missing-bg/65 p-4">
                  <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-missing">
                    <span className="h-2 w-2 rounded-full bg-missing" />
                    Still to decide · {missing.length}
                  </p>
                  <ul className="space-y-2">
                    {missing.map((item, index) => (
                      <li
                        key={`${item.category}-${item.topic}-${index}`}
                        className="rounded-xl bg-surface/75 px-3 py-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-missing/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-missing">
                            {item.category}
                          </span>
                          <span className="text-sm font-semibold text-strong">{item.topic}</span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-ink/75">
                          {item.why_it_matters}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <details className="mt-4 rounded-2xl border border-line bg-paper/60 p-4">
              <summary className="cursor-pointer text-sm font-bold text-strong">
                View the draft brief
              </summary>
              <div className="mt-3 space-y-2">
                {draftRows.map((row) => (
                  <div key={row.label} className="rounded-xl border border-line bg-surface px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                      {row.label}
                    </p>
                    <p
                      className={`mt-0.5 text-sm leading-6 ${
                        row.pending ? 'font-semibold text-unclear' : 'text-ink'
                      }`}
                    >
                      {row.value}
                    </p>
                  </div>
                ))}
              </div>
            </details>

            <div className="mt-5 space-y-4">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-paper/60 p-4 transition hover:border-teal/35">
                <input
                  type="checkbox"
                  checked={scopeConfirmed}
                  onChange={(event) => setScopeConfirmed(event.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-teal)]"
                />
                <span>
                  <span className="block text-sm font-bold text-strong">
                    The scope above is correct
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted">
                    If anything is missing or wrong, note it below or choose “Request changes” at
                    sign-off.
                  </span>
                </span>
              </label>

              <div>
                <label
                  htmlFor="client-scope-changes"
                  className="text-xs font-bold uppercase tracking-[0.13em] text-muted"
                >
                  Anything missing or incorrect? <span className="font-medium normal-case">(optional)</span>
                </label>
                <textarea
                  id="client-scope-changes"
                  value={scopeChanges}
                  maxLength={MAX_CLIENT_NOTE_CHARS}
                  onChange={(event) => setScopeChanges(event.target.value)}
                  rows={4}
                  placeholder="Add corrections or extra details…"
                  className="mt-2 w-full resize-y rounded-2xl border border-line bg-paper/70 p-3.5 text-sm leading-6 text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <button
                type="button"
                onClick={() => goToStep(0)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-strong transition hover:border-teal/50 hover:text-teal"
              >
                <ArrowLeft size={16} weight="bold" />
                Back
              </button>
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
              >
                Next: sign off
                <ArrowRight size={16} weight="bold" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6">
            <div>
              <h2 className="font-display text-[26px] font-semibold leading-tight text-strong">
                Sign off
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Send your answers and confirm whether the project can move forward.
              </p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-line bg-paper/60 p-4">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">
                  <ListChecks size={15} className="text-teal" />
                  Questions
                </p>
                <p className="mt-1.5 text-sm font-bold text-strong">
                  {answeredCount} of {questions.length} answered
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-paper/60 p-4">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">
                  <ShieldCheck size={15} className="text-teal" />
                  Scope
                </p>
                <p className="mt-1.5 text-sm font-bold text-strong">
                  {scopeConfirmed ? 'Confirmed' : 'Not confirmed yet'}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-paper/60 p-4">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">
                  <Quotes size={15} className="text-teal" />
                  Open items
                </p>
                <p className="mt-1.5 text-sm font-bold text-strong">
                  {unclear.length + missing.length} to discuss
                </p>
              </div>
            </div>

            <fieldset className="mt-5">
              <legend className="text-sm font-bold text-strong">Your decision</legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                    decision === 'approved'
                      ? 'border-confirmed/45 bg-confirmed-bg/55'
                      : 'border-line bg-paper/60 hover:border-confirmed/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="client-decision"
                    value="approved"
                    checked={decision === 'approved'}
                    onChange={(event) => setDecision(event.target.value)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-confirmed)]"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-bold text-strong">
                      <CheckCircle size={16} weight="fill" className="text-confirmed" />
                      Approve the scope
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-muted">
                      The requirements and scope are correct to proceed.
                    </span>
                  </span>
                </label>
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                    decision === 'changes_requested'
                      ? 'border-unclear/45 bg-unclear-bg/55'
                      : 'border-line bg-paper/60 hover:border-unclear/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="client-decision"
                    value="changes_requested"
                    checked={decision === 'changes_requested'}
                    onChange={(event) => setDecision(event.target.value)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-unclear)]"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-bold text-strong">
                      <WarningCircle size={16} weight="fill" className="text-unclear" />
                      Request changes
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-muted">
                      Some requirements need clarification or correction first.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="client-name" className="text-xs font-bold uppercase tracking-[0.13em] text-muted">
                  Your name <span className="text-missing">*</span>
                </label>
                <input
                  id="client-name"
                  type="text"
                  required
                  maxLength={120}
                  value={clientName}
                  onChange={(event) => setClientName(event.target.value)}
                  placeholder="Your full name"
                  className="mt-2 w-full rounded-xl border border-line bg-paper/70 px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
                />
              </div>
              <div>
                <label htmlFor="client-company" className="text-xs font-bold uppercase tracking-[0.13em] text-muted">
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
              <label htmlFor="client-message" className="text-xs font-bold uppercase tracking-[0.13em] text-muted">
                Note to the project owner <span className="font-medium normal-case">(optional)</span>
              </label>
              <textarea
                id="client-message"
                value={message}
                maxLength={MAX_CLIENT_NOTE_CHARS}
                onChange={(event) => setMessage(event.target.value)}
                rows={4}
                placeholder="Anything else the project owner should know?"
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
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-strong transition hover:border-teal/50 hover:text-teal"
              >
                <ArrowLeft size={16} weight="bold" />
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <ArrowClockwise size={16} weight="bold" className="animate-spin" />
                ) : (
                  <CheckCircle size={16} weight="fill" />
                )}
                {submitting
                  ? 'Sending your review…'
                  : decision === 'approved'
                    ? 'Approve & send review'
                    : 'Send change request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </ReviewShell>
  )
}
