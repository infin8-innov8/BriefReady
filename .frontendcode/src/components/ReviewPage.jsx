import { useEffect, useState } from 'react'
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  Copy,
  FloppyDisk,
  LockKey,
  Quotes,
  ShieldCheck,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react'
import { analyzeClientRequest } from '../api'
import { priorityStyles } from '../data/samples'
import { UnderlineScribble } from './Doodles'

// The tabs map directly to the structured sections returned by /api/analyze/.
const tabs = [
  { id: 'review', label: 'Review' },
  { id: 'brief', label: 'Draft Brief' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'questions', label: 'Questions' },
]

// Saved results are a signed-in, browser-local convenience feature. They are
// never written to the backend database.
const SAVED_ANALYSES_KEY = 'briefready_saved_analyses'

function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="paper-grid absolute inset-x-0 top-0 h-[420px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="absolute -right-32 top-24 h-[440px] w-[440px] rounded-full bg-[#d8eef2] blur-3xl opacity-60" />
      <div className="absolute -left-24 top-64 h-[320px] w-[320px] rounded-full bg-[#fff0cf] blur-3xl opacity-50" />
    </div>
  )
}

// Render the original message while preserving exact casing from the source,
// even though quote lookup is case-insensitive.
function MessageWithHighlight({ text, quote }) {
  if (!quote) return text
  const index = text.toLowerCase().indexOf(quote.toLowerCase())
  if (index === -1) return text
  return (
    <>
      {text.slice(0, index)}
      <mark className="quote-mark quote-mark-active">{text.slice(index, index + quote.length)}</mark>
      {text.slice(index + quote.length)}
    </>
  )
}

// Build plain-text clipboard output for the active analysis tab.
function buildTabCopyText(tab, analysis) {
  if (tab === 'brief') {
    return analysis.brief
      .map((row) => `${row.label}: ${row.value}${row.pending ? ' [To be confirmed]' : ''}`)
      .join('\n')
  }
  if (tab === 'checklist') {
    return analysis.checklist
      .map((item) => `- ${item.text}${item.pending ? ' (To be confirmed)' : ''}`)
      .join('\n')
  }
  if (tab === 'questions') {
    return buildQuestionsCopyText(analysis)
  }

  const confirmed = analysis.confirmed
    .map((item) => `- ${item.label}: "${item.quote}"`)
    .join('\n')
  const unclear = analysis.unclear
    .map((item) => `- ${item.label}: "${item.quote}" — ${item.why}`)
    .join('\n')
  const missing = analysis.missing.map((item) => `- ${item}`).join('\n')
  return `CONFIRMED\n${confirmed || '- None'}\n\nUNCLEAR\n${unclear || '- None'}\n\nMISSING\n${missing || '- None'}`
}

function buildQuestionsCopyText(analysis) {
  return analysis.questions
    .map((question, index) => `${index + 1}. [${question.priority}] ${question.text}`)
    .join('\n')
}

// Step 2 of the product flow: show loading, error and result states for the
// client request, keeping every unresolved detail visibly marked as pending.
export default function ReviewPage({
  requestText,
  user,
  onOpenAuth,
  onEditRequest,
  onStartNew,
  onGoHome,
}) {
  const cleanedText = (requestText || '').trim()
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(Boolean(cleanedText))
  const [error, setError] = useState('')
  const [retryNonce, setRetryNonce] = useState(0)
  const [activeTab, setActiveTab] = useState('review')
  const [activeQuote, setActiveQuote] = useState(null)
  const [copiedTarget, setCopiedTarget] = useState(null)
  const [resultSaved, setResultSaved] = useState(false)
  const [saveError, setSaveError] = useState('')

  // Reset transient viewer state whenever the underlying client request changes.
  useEffect(() => {
    setActiveTab('review')
    setActiveQuote(null)
    setCopiedTarget(null)
    setResultSaved(false)
    setSaveError('')
  }, [cleanedText])

  // Fetch analysis on mount, when the request changes, or when Retry increments
  // retryNonce. The active flag ignores stale responses after unmount/re-submit.
  useEffect(() => {
    if (!cleanedText) {
      setLoading(false)
      setAnalysis(null)
      setError('')
      return undefined
    }

    let active = true
    setLoading(true)
    setError('')
    setAnalysis(null)

    analyzeClientRequest(cleanedText)
      .then((result) => {
        if (!active) return
        setAnalysis(result)
        setLoading(false)
      })
      .catch((requestError) => {
        if (!active) return
        setError(
          requestError?.message ||
            'The analysis service could not complete this request. Please try again.',
        )
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [cleanedText, retryNonce])

  async function copyToClipboard(target, text) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedTarget(target)
      window.setTimeout(() => setCopiedTarget(null), 1800)
    } catch {
      setCopiedTarget(null)
    }
  }

  // Guests are prompted to sign up before saving; signed-in results are stored
  // locally under the user's email, capped at the 10 most recent analyses.
  function handleSaveResult() {
    if (!user) {
      onOpenAuth('signup')
      return
    }
    if (!analysis) return

    try {
      const key = `${SAVED_ANALYSES_KEY}:${user.email}`
      let existing = []
      try {
        const parsed = JSON.parse(window.localStorage.getItem(key) || '[]')
        existing = Array.isArray(parsed) ? parsed : []
      } catch {
        existing = []
      }

      const next = [
        { id: Date.now(), text: cleanedText, analysis, savedAt: new Date().toISOString() },
        ...existing,
      ].slice(0, 10)
      window.localStorage.setItem(key, JSON.stringify(next))
      setResultSaved(true)
      setSaveError('')
    } catch {
      setSaveError('This browser could not save the analysis. Check your storage settings and try again.')
    }
  }

  function toggleQuote(quote) {
    setActiveQuote((current) => (current === quote ? null : quote))
  }

  const isLoading = loading
  const isEmpty = !cleanedText
  const hasError = Boolean(error) && !isLoading
  const hasResult = Boolean(analysis) && !isLoading && !hasError

  return (
    <section className="relative overflow-hidden pb-20 pt-28 sm:pt-32 lg:pb-28 lg:pt-36">
      <Backdrop />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={isEmpty ? onGoHome : onEditRequest}
            className="inline-flex items-center gap-2 text-sm font-bold text-muted transition hover:text-navy"
          >
            <ArrowLeft size={16} weight="bold" />
            {isEmpty ? 'Back to home' : 'Edit request'}
          </button>

          {hasResult && (
            <button
              type="button"
              onClick={handleSaveResult}
              disabled={resultSaved}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition ${
                resultSaved
                  ? 'cursor-default border-confirmed/25 bg-confirmed-bg text-confirmed'
                  : 'border-line bg-white text-navy hover:border-teal/50 hover:bg-soft'
              }`}
            >
              {user ? (
                resultSaved ? <Check size={15} weight="bold" /> : <FloppyDisk size={15} />
              ) : (
                <LockKey size={15} />
              )}
              {user
                ? resultSaved
                  ? 'Result saved on this device'
                  : 'Save result'
                : 'Sign in to save result'}
            </button>
          )}
        </div>

        <div className="mt-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-white/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal shadow-sm backdrop-blur">
            <Sparkle size={13} weight="fill" />
            Step 2 of 3 · Analysis
          </div>

          {isEmpty ? (
            <>
              <h1 className="mt-5 max-w-[760px] font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-navy sm:text-[54px] lg:text-[60px] text-balance">
                No client request to review yet.
              </h1>
              <p className="mt-6 max-w-[630px] text-base leading-7 text-muted sm:text-[17px] sm:leading-8">
                Paste the client’s wording first. BriefReady will compare it against confirmed facts,
                unclear phrases, and missing decisions, then suggest the questions to ask next.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={onStartNew}
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-navy px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-navy/15 transition hover:-translate-y-0.5 hover:bg-blue"
                >
                  Paste a request
                  <ArrowRight
                    size={18}
                    weight="bold"
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </button>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white/80 px-6 py-3.5 text-sm font-bold text-navy transition hover:border-teal/50 hover:bg-white"
                >
                  Back to home
                </button>
              </div>
            </>
          ) : isLoading ? (
            <>
              <h1 className="mt-5 max-w-[760px] font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-navy sm:text-[54px] lg:text-[60px] text-balance">
                Reading the client’s{' '}
                <span className="relative inline-block text-teal">
                  words.
                  <UnderlineScribble className="absolute -bottom-2 left-0 h-3 w-full text-[#e3b45a]" />
                </span>
              </h1>
              <p className="mt-6 max-w-[650px] text-base leading-7 text-muted sm:text-[17px] sm:leading-8">
                Comparing every phrase against confirmed facts, unclear wording, and missing
                decisions. Nemotron can take up to a minute to think carefully — keep this page open.
              </p>
            </>
          ) : hasError ? (
            <>
              <h1 className="mt-5 max-w-[760px] font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-navy sm:text-[54px] lg:text-[60px] text-balance">
                We couldn’t finish the review.
              </h1>
              <p className="mt-6 max-w-[630px] text-base leading-7 text-muted sm:text-[17px] sm:leading-8">
                Your request is still here. Try the analysis again, or edit the wording before
                retrying.
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-5 max-w-[780px] font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-navy sm:text-[54px] lg:text-[60px] text-balance">
                Here’s what the client{' '}
                <span className="relative inline-block text-teal">
                  actually said.
                  <UnderlineScribble className="absolute -bottom-2 left-0 h-3 w-full text-[#e3b45a]" />
                </span>
              </h1>
              <p className="mt-6 max-w-[680px] text-base leading-7 text-muted sm:text-[17px] sm:leading-8">
                Every confirmed and unclear point is traced back to the original wording. Missing
                decisions stay visibly open as “To be confirmed” — never guessed.
              </p>
            </>
          )}
        </div>

        {hasResult && (
          <>
            <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: 'Confirmed facts',
                  count: analysis.confirmed.length,
                  dot: 'bg-confirmed',
                  tone: 'text-confirmed',
                },
                {
                  label: 'Unclear phrases',
                  count: analysis.unclear.length,
                  dot: 'bg-unclear',
                  tone: 'text-unclear',
                },
                {
                  label: 'Missing decisions',
                  count: analysis.missing.length,
                  dot: 'bg-missing',
                  tone: 'text-missing',
                },
                {
                  label: 'Questions suggested',
                  count: analysis.questions.length,
                  dot: 'bg-teal',
                  tone: 'text-teal',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-line bg-white/85 px-4 py-3.5 shadow-sm"
                >
                  <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                    <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                    {item.label}
                  </p>
                  <p className={`mt-2 font-display text-3xl font-semibold ${item.tone}`}>
                    {item.count}
                  </p>
                </div>
              ))}
            </div>

            {saveError && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
                <WarningCircle size={16} className="mt-0.5 shrink-0" />
                {saveError}
              </p>
            )}
          </>
        )}

        {isEmpty && (
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              ['01', 'Paste the exact wording', 'Keep the message in the client’s own words.'],
              ['02', 'Compare every point', 'See confirmed facts, unclear phrases, and missing decisions.'],
              ['03', 'Ask better questions', 'Use prioritised questions before you quote a price.'],
            ].map(([number, title, text]) => (
              <div key={number} className="rounded-2xl border border-line bg-white/80 p-5">
                <span className="font-hand text-2xl text-teal">{number}</span>
                <p className="mt-2 text-sm font-bold text-navy">{title}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{text}</p>
              </div>
            ))}
          </div>
        )}

        {isLoading && (
          <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="rounded-[28px] border border-line bg-white p-5 soft-shadow sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-muted">
                    Original client message
                  </p>
                  <p className="mt-1 text-sm font-semibold text-navy">Pasted request</p>
                </div>
                <span className="rounded-full bg-soft px-3 py-1 text-xs font-semibold text-muted ring-1 ring-line">
                  Exact source
                </span>
              </div>
              <blockquote className="mt-4 rounded-[20px] rounded-tl-md border border-line bg-paper/70 p-5 text-[15px] leading-7 text-ink sm:text-base">
                {cleanedText}
              </blockquote>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-teal" />
                Your message is sent to the BriefReady analysis API and is not saved to a database.
              </p>
            </div>

            <div className="rounded-[28px] border border-line bg-white p-6 soft-shadow sm:p-7">
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal/10 text-teal">
                  <ArrowClockwise size={24} weight="bold" className="animate-spin" />
                </span>
                <div>
                  <p className="text-base font-bold text-navy">Analyzing client wording</p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Separating confirmed facts, unclear terms, and missing decisions…
                  </p>
                </div>
              </div>

              <div className="mt-7 space-y-4 animate-pulse">
                {[
                  'border-confirmed/20 bg-confirmed-bg/55',
                  'border-unclear/20 bg-unclear-bg/55',
                  'border-missing/20 bg-missing-bg/55',
                ].map((tone, index) => (
                  <div key={tone} className={`rounded-2xl border p-4 ${tone}`}>
                    <div className="h-3 w-32 rounded-full bg-ink/10" />
                    <div className="mt-3 h-3 w-full rounded-full bg-ink/[0.07]" />
                    <div
                      className={`mt-2 h-3 rounded-full bg-ink/[0.07] ${
                        index === 1 ? 'w-4/5' : index === 2 ? 'w-2/3' : 'w-11/12'
                      }`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {hasError && (
          <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="rounded-[28px] border border-line bg-white p-5 soft-shadow sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-muted">
                Original client message
              </p>
              <blockquote className="mt-4 rounded-[20px] rounded-tl-md border border-line bg-paper/70 p-5 text-[15px] leading-7 text-ink sm:text-base">
                {cleanedText}
              </blockquote>
            </div>

            <div className="rounded-[28px] border border-missing/20 bg-white p-6 soft-shadow sm:p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-missing-bg text-missing">
                <WarningCircle size={22} weight="duotone" />
              </span>
              <h2 className="mt-4 font-display text-[28px] font-semibold leading-tight text-navy">
                Analysis could not complete.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted">{error}</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setRetryNonce((value) => value + 1)}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  <ArrowClockwise size={17} weight="bold" />
                  Try again
                </button>
                <button
                  type="button"
                  onClick={onEditRequest}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-teal/50 hover:bg-soft"
                >
                  Edit request
                </button>
              </div>
            </div>
          </div>
        )}

        {hasResult && (
          <>
            <div className="mt-8 overflow-hidden rounded-[28px] border border-line bg-white soft-shadow-lg">
              <div className="flex flex-col gap-3 border-b border-line bg-soft/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-confirmed status-pulse" />
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
                    Client wording vs analysis
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-confirmed ring-1 ring-confirmed/20">
                    <ShieldCheck size={14} weight="fill" />
                    Quotes verified
                  </span>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy ring-1 ring-line">
                    Exact wording kept
                  </span>
                </div>
              </div>

              <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
                <div className="border-b border-line bg-paper/70 p-5 sm:p-7 lg:border-b-0 lg:border-r">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.15em] text-muted">
                        Original client message
                      </p>
                      <p className="mt-1 text-sm font-semibold text-navy">
                        {cleanedText.length.toLocaleString()} characters
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy ring-1 ring-line">
                      Source text
                    </span>
                  </div>

                  <blockquote className="mt-4 rounded-[20px] rounded-tl-md border border-line bg-white p-5 text-[15px] leading-7 text-ink soft-shadow sm:text-base">
                    <MessageWithHighlight text={cleanedText} quote={activeQuote} />
                  </blockquote>

                  {analysis.unclear.length > 0 && (
                    <div className="mt-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-muted">
                        Flagged wording
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {analysis.unclear.map((item) => (
                          <button
                            key={`${item.label}-${item.quote}`}
                            type="button"
                            onClick={() => toggleQuote(item.quote)}
                            aria-pressed={activeQuote === item.quote}
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold text-unclear transition hover:-translate-y-0.5 ${
                              activeQuote === item.quote
                                ? 'bg-unclear/15 ring-1 ring-unclear/40'
                                : 'bg-unclear-bg'
                            }`}
                          >
                            “{item.quote}” → {item.why}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted">
                    <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-teal" />
                    Click any Confirmed or Unclear item to highlight its exact words in the
                    client’s message.
                  </p>
                </div>

                <div className="p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5 rounded-xl bg-soft p-1.5">
                      {tabs.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(tab.id)
                            setCopiedTarget(null)
                          }}
                          aria-pressed={activeTab === tab.id}
                          className={`rounded-lg px-3 py-2 text-xs font-bold transition sm:text-[13px] ${
                            activeTab === tab.id
                              ? 'bg-white text-navy shadow-sm'
                              : 'text-muted hover:text-navy'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard('tab', buildTabCopyText(activeTab, analysis))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-navy transition hover:border-teal hover:text-teal"
                    >
                      {copiedTarget === 'tab' ? (
                        <Check size={15} weight="bold" />
                      ) : (
                        <Copy size={15} />
                      )}
                      {copiedTarget === 'tab' ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div key={`${cleanedText.slice(0, 24)}-${activeTab}`} className="tab-panel-enter mt-5">
                    {activeTab === 'review' && (
                      <div className="space-y-3">
                        <div className="rounded-2xl border border-confirmed/20 bg-confirmed-bg/60 p-4">
                          <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-confirmed">
                            <span className="h-2 w-2 rounded-full bg-confirmed" />
                            Confirmed · {analysis.confirmed.length}
                          </p>
                          {analysis.confirmed.length > 0 ? (
                            <div className="space-y-2">
                              {analysis.confirmed.map((item) => (
                                <button
                                  key={`${item.label}-${item.quote}`}
                                  type="button"
                                  onClick={() => toggleQuote(item.quote)}
                                  className={`block w-full rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                                    activeQuote === item.quote
                                      ? 'border-confirmed bg-white shadow-sm'
                                      : 'border-transparent bg-white/75 hover:border-confirmed/35'
                                  }`}
                                >
                                  <span className="font-semibold text-navy">{item.label}:</span>{' '}
                                  <span className="text-muted">“{item.quote}”</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm leading-6 text-muted">
                              No explicit facts could be confidently confirmed.
                            </p>
                          )}
                        </div>

                        <div className="rounded-2xl border border-unclear/20 bg-unclear-bg/65 p-4">
                          <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-unclear">
                            <span className="h-2 w-2 rounded-full bg-unclear" />
                            Unclear · {analysis.unclear.length}
                          </p>
                          {analysis.unclear.length > 0 ? (
                            <div className="space-y-2">
                              {analysis.unclear.map((item) => (
                                <button
                                  key={`${item.label}-${item.quote}`}
                                  type="button"
                                  onClick={() => toggleQuote(item.quote)}
                                  className={`block w-full rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                                    activeQuote === item.quote
                                      ? 'border-unclear bg-white shadow-sm'
                                      : 'border-transparent bg-white/75 hover:border-unclear/35'
                                  }`}
                                >
                                  <p>
                                    <span className="font-semibold text-navy">{item.label}:</span>{' '}
                                    <span className="text-muted">“{item.quote}”</span>
                                  </p>
                                  <p className="mt-1 text-xs leading-5 text-unclear">{item.why}</p>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm leading-6 text-muted">
                              No ambiguous wording was flagged.
                            </p>
                          )}
                        </div>

                        <div className="rounded-2xl border border-missing/20 bg-missing-bg/65 p-4">
                          <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-missing">
                            <span className="h-2 w-2 rounded-full bg-missing" />
                            Missing · {analysis.missing.length}
                          </p>
                          {analysis.missing.length > 0 ? (
                            <ul className="space-y-1.5">
                              {analysis.missing.map((item) => (
                                <li
                                  key={item}
                                  className="flex items-start gap-2 text-sm leading-6 text-ink/85"
                                >
                                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-missing/70" />
                                  {item}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm leading-6 text-muted">
                              No obvious missing decisions were found.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {activeTab === 'brief' && (
                      <div className="space-y-2.5">
                        {analysis.brief.map((row) => (
                          <div
                            key={row.label}
                            className="rounded-xl border border-line bg-paper/60 px-4 py-3"
                          >
                            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                              {row.label}
                            </p>
                            <p
                              className={`mt-1 text-sm leading-6 ${
                                row.pending
                                  ? 'font-semibold text-unclear'
                                  : 'font-medium text-ink'
                              }`}
                            >
                              {row.value}
                              {row.pending && (
                                <span className="ml-2 rounded-full bg-unclear-bg px-2 py-0.5 text-[10px] font-bold text-unclear">
                                  To be confirmed
                                </span>
                              )}
                            </p>
                            {!row.pending && row.quote && (
                              <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-muted">
                                <Quotes size={14} className="mt-0.5 shrink-0 text-teal" />
                                Source: “{row.quote}”
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {activeTab === 'checklist' && (
                      <ul className="space-y-2.5">
                        {analysis.checklist.map((item) => (
                          <li
                            key={item.text}
                            className="flex items-start gap-3 rounded-xl border border-line bg-paper/60 px-4 py-3 text-sm leading-6 text-ink"
                          >
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                item.pending
                                  ? 'border-dashed border-unclear/60 bg-unclear-bg text-unclear'
                                  : 'border-confirmed bg-confirmed-bg text-confirmed'
                              }`}
                            >
                              {item.pending ? '?' : <Check size={12} weight="bold" />}
                            </span>
                            <span>
                              {item.text}
                              {item.pending && (
                                <span className="ml-2 whitespace-nowrap text-[11px] font-semibold text-unclear">
                                  [To be confirmed]
                                </span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {activeTab === 'questions' && (
                      <div className="space-y-2.5">
                        {analysis.questions.length > 0 ? (
                          analysis.questions.map((question, index) => (
                            <div
                              key={question.text}
                              className="flex items-start gap-3 rounded-xl border border-line bg-paper/60 px-4 py-3"
                            >
                              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white">
                                {index + 1}
                              </span>
                              <div>
                                <span
                                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityStyles[question.priority]}`}
                                >
                                  {question.priority}
                                </span>
                                <p className="mt-1.5 text-sm leading-6 text-ink">
                                  {question.text}
                                </p>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="rounded-xl border border-line bg-paper/60 p-4 text-sm leading-6 text-muted">
                            No follow-up questions were generated for this message.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {analysis.questions.length > 0 && (
              <div className="mt-8 rounded-[28px] border border-line bg-white p-6 soft-shadow sm:p-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-teal">
                      <Sparkle size={13} weight="fill" />
                      Suggested client questions
                    </p>
                    <h2 className="mt-3 font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-navy sm:text-[40px]">
                      Ask these before you quote.
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
                      Ranked by what blocks progress first. Copy them into WhatsApp, Slack, or email
                      and replace any guesswork with the client’s answer.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard('questions', buildQuestionsCopyText(analysis))
                    }
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-teal/50 hover:bg-soft"
                  >
                    {copiedTarget === 'questions' ? (
                      <Check size={16} weight="bold" />
                    ) : (
                      <Copy size={16} />
                    )}
                    {copiedTarget === 'questions' ? 'Questions copied' : 'Copy all questions'}
                  </button>
                </div>

                <div className="mt-7 grid gap-3 md:grid-cols-2">
                  {analysis.questions.map((question, index) => (
                    <div
                      key={question.text}
                      className="flex items-start gap-3 rounded-2xl border border-line bg-paper/60 p-4"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                        {index + 1}
                      </span>
                      <div>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityStyles[question.priority]}`}
                        >
                          {question.priority}
                        </span>
                        <p className="mt-1.5 text-sm leading-6 text-ink">{question.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={onEditRequest}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-teal/50 hover:bg-soft"
              >
                <ArrowLeft size={16} weight="bold" />
                Edit request
              </button>
              <button
                type="button"
                onClick={onStartNew}
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-navy px-6 py-3.5 text-sm font-bold text-white transition hover:bg-blue"
              >
                Start another request
                <ArrowRight
                  size={17}
                  weight="bold"
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
