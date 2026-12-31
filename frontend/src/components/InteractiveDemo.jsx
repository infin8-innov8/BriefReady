import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowClockwise, Check, Copy, Cursor } from '@phosphor-icons/react'
import { samples, priorityStyles } from '../data/samples'

const tabs = [
  { id: 'review', label: 'Review' },
  { id: 'brief', label: 'Draft Brief' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'questions', label: 'Questions' },
]

const AUTO_TOUR_INTERVAL = 2800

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

function buildCopyText(tab, sample) {
  if (tab === 'brief') {
    return sample.brief
      .map((row) => `${row.label}: ${row.value}${row.pending ? ' [To be confirmed]' : ''}`)
      .join('\n')
  }
  if (tab === 'checklist') {
    return sample.checklist
      .map((item) => `- ${item.text}${item.pending ? ' (To be confirmed)' : ''}`)
      .join('\n')
  }
  if (tab === 'questions') {
    return sample.questions
      .map((q, index) => `${index + 1}. ${q.text}`)
      .join('\n')
  }
  const confirmed = sample.confirmed
    .map((item) => `- ${item.label}: "${item.quote}"`)
    .join('\n')
  const unclear = sample.unclear
    .map((item) => `- ${item.label}: "${item.quote}" — ${item.why}`)
    .join('\n')
  const missing = sample.missing.map((item) => `- ${item}`).join('\n')
  return `CONFIRMED\n${confirmed}\n\nUNCLEAR\n${unclear}\n\nMISSING\n${missing}`
}

export default function InteractiveDemo() {
  const [sampleIndex, setSampleIndex] = useState(0)
  const [activeTab, setActiveTab] = useState('review')
  const [hoverQuote, setHoverQuote] = useState(null)
  const [pinnedQuote, setPinnedQuote] = useState(null)
  const [autoQuote, setAutoQuote] = useState(null)
  const [autoPointId, setAutoPointId] = useState(null)
  const [pointer, setPointer] = useState({ x: 0, y: 0, ready: false })
  const [tourPaused, setTourPaused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [copied, setCopied] = useState(false)
  const panelRef = useRef(null)

  const sample = samples[sampleIndex]
  const activeQuote = hoverQuote || pinnedQuote || (activeTab === 'review' ? autoQuote : null)

  const findings = useMemo(
    () => [
      ...sample.confirmed.map((item, index) => ({
        id: `confirmed-${index}`,
        quote: item.quote,
      })),
      ...sample.unclear.map((item, index) => ({
        id: `unclear-${index}`,
        quote: item.quote,
      })),
    ],
    [sample],
  )

  const tourActive =
    activeTab === 'review' &&
    !reducedMotion &&
    !hoverQuote &&
    !pinnedQuote &&
    !tourPaused &&
    findings.length > 0

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!media) return undefined
    const update = () => setReducedMotion(media.matches)
    update()
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])

  useEffect(() => {
    if (!tourActive) return undefined
    let step = -1
    const advance = () => {
      step = (step + 1) % findings.length
      const next = findings[step]
      setAutoQuote(next.quote)
      setAutoPointId(next.id)
    }
    const kickoff = window.setTimeout(advance, 500)
    const interval = window.setInterval(advance, AUTO_TOUR_INTERVAL)
    return () => {
      window.clearTimeout(kickoff)
      window.clearInterval(interval)
    }
  }, [tourActive, findings, sampleIndex])

  useEffect(() => {
    if (!autoPointId || activeTab !== 'review' || hoverQuote || pinnedQuote) return undefined
    const panel = panelRef.current
    if (!panel) return undefined
    let frame
    function placePointer() {
      const target = panel.querySelector(`[data-finding-id="${autoPointId}"]`)
      if (!target) return
      const panelRect = panel.getBoundingClientRect()
      const targetRect = target.getBoundingClientRect()
      setPointer({
        x: targetRect.right - panelRect.left - 4,
        y: targetRect.top - panelRect.top + 6,
        ready: true,
      })
    }
    frame = window.requestAnimationFrame(placePointer)
    const settle = window.setTimeout(placePointer, 380)
    window.addEventListener('resize', placePointer)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      window.removeEventListener('resize', placePointer)
    }
  }, [autoPointId, autoQuote, activeTab, sampleIndex, hoverQuote, pinnedQuote])

  const showPointer = Boolean(
    tourActive && autoPointId && pointer.ready && activeQuote === autoQuote,
  )

  function resetTourState() {
    setHoverQuote(null)
    setPinnedQuote(null)
    setAutoQuote(null)
    setAutoPointId(null)
    setPointer((current) => ({ ...current, ready: false }))
  }

  function nextSample() {
    setSampleIndex((current) => (current + 1) % samples.length)
    resetTourState()
    setActiveTab('review')
    setCopied(false)
  }

  function selectTab(tab) {
    setActiveTab(tab)
    resetTourState()
    setCopied(false)
  }

  function handleFindingEnter(quote) {
    setHoverQuote(quote)
  }

  function handleFindingLeave(quote) {
    setHoverQuote((current) => (current === quote ? null : current))
  }

  function handleFindingClick(quote) {
    setPinnedQuote((current) => (current === quote ? null : quote))
  }

  async function handleCopy() {
    const text = buildCopyText(activeTab, sample)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-surface soft-shadow-lg">
      <div className="flex flex-col gap-3 border-b border-line bg-soft/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-confirmed status-pulse" />
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
            Live sample preview
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setTourPaused((paused) => !paused)}
              aria-pressed={!tourPaused}
              title={tourPaused ? 'Resume the automatic pointer tour' : 'Pause the automatic pointer tour'}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-bold text-muted ring-1 ring-line transition hover:text-teal hover:ring-teal/40"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  tourPaused ? 'bg-muted/50' : 'bg-teal status-pulse'
                }`}
              />
              {tourPaused ? 'Resume auto tour' : 'Auto tour on'}
            </button>
          )}
          <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-strong ring-1 ring-line">
            {sample.tag}
          </span>
          <button
            type="button"
            onClick={nextSample}
            className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-bold text-blue ring-1 ring-line transition hover:bg-primary-hover hover:text-white hover:ring-blue focus-visible:outline-none"
          >
            <ArrowClockwise size={14} weight="bold" />
            Load another sample
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
        <div className="border-b border-line bg-paper/70 p-5 sm:p-7 lg:border-b-0 lg:border-r">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-muted">
                Original client message
              </p>
              <p className="mt-1 text-sm font-semibold text-strong">{sample.label}</p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-bold text-teal">
              {sampleIndex + 1}/{samples.length}
            </div>
          </div>

          <blockquote className="rounded-[20px] rounded-tl-md border border-line bg-surface p-5 text-[15px] leading-7 text-ink soft-shadow sm:text-base">
            <MessageWithHighlight text={sample.original} quote={activeQuote} />
          </blockquote>

          <div className="mt-4 flex flex-wrap gap-2">
            {sample.unclear.map((item) => (
              <button
                key={item.quote}
                type="button"
                onMouseEnter={() => handleFindingEnter(item.quote)}
                onMouseLeave={() => handleFindingLeave(item.quote)}
                onFocus={() => handleFindingEnter(item.quote)}
                onBlur={() => handleFindingLeave(item.quote)}
                onClick={() => handleFindingClick(item.quote)}
                aria-pressed={activeQuote === item.quote}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold text-unclear transition hover:-translate-y-0.5 ${
                  activeQuote === item.quote
                    ? 'bg-unclear/15 ring-1 ring-unclear/40'
                    : 'bg-unclear-bg'
                }`}
              >
                “{item.quote}” → {item.chip}
              </button>
            ))}
          </div>

          <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted">
            <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-teal" />
            Hover or click any finding to trace its exact words in the client’s message. The
            automatic pointer shows how it works — this demo runs locally in your browser.
          </p>
        </div>

        <div ref={panelRef} className="relative p-5 sm:p-7">
          <div
            aria-hidden="true"
            className={`demo-pointer ${showPointer ? 'is-visible' : ''}`}
            style={{ left: pointer.x, top: pointer.y }}
          >
            <span className="demo-pointer-ring" />
            <Cursor size={24} weight="fill" className="relative text-teal drop-shadow-sm" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-soft p-1.5">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectTab(tab.id)}
                  aria-pressed={activeTab === tab.id}
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition sm:text-[13px] ${
                    activeTab === tab.id
                      ? 'bg-surface text-strong shadow-sm'
                      : 'text-muted hover:text-strong'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-bold text-strong transition hover:border-teal hover:text-teal"
            >
              {copied ? <Check size={15} weight="bold" /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div key={`${sample.id}-${activeTab}`} className="tab-panel-enter mt-5">
            {activeTab === 'review' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-confirmed/20 bg-confirmed-bg/60 p-4">
                  <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-confirmed">
                    <span className="h-2 w-2 rounded-full bg-confirmed" />
                    Confirmed · {sample.confirmed.length}
                  </p>
                  <div className="space-y-2">
                    {sample.confirmed.map((item, index) => (
                      <button
                        key={item.label}
                        type="button"
                        data-finding-id={`confirmed-${index}`}
                        onMouseEnter={() => handleFindingEnter(item.quote)}
                        onMouseLeave={() => handleFindingLeave(item.quote)}
                        onFocus={() => handleFindingEnter(item.quote)}
                        onBlur={() => handleFindingLeave(item.quote)}
                        onClick={() => handleFindingClick(item.quote)}
                        aria-pressed={activeQuote === item.quote}
                        className={`demo-finding block w-full rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                          activeQuote === item.quote
                            ? 'border-confirmed bg-surface shadow-sm'
                            : 'border-transparent bg-surface/75 hover:border-confirmed/35 hover:shadow-sm'
                        }`}
                      >
                        <span className="font-semibold text-strong">{item.label}:</span>{' '}
                        <span className="text-muted">“{item.quote}”</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-unclear/20 bg-unclear-bg/65 p-4">
                  <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-unclear">
                    <span className="h-2 w-2 rounded-full bg-unclear" />
                    Unclear · {sample.unclear.length}
                  </p>
                  <div className="space-y-2">
                    {sample.unclear.map((item, index) => (
                      <button
                        key={item.label}
                        type="button"
                        data-finding-id={`unclear-${index}`}
                        onMouseEnter={() => handleFindingEnter(item.quote)}
                        onMouseLeave={() => handleFindingLeave(item.quote)}
                        onFocus={() => handleFindingEnter(item.quote)}
                        onBlur={() => handleFindingLeave(item.quote)}
                        onClick={() => handleFindingClick(item.quote)}
                        aria-pressed={activeQuote === item.quote}
                        className={`demo-finding block w-full rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                          activeQuote === item.quote
                            ? 'border-unclear bg-surface shadow-sm'
                            : 'border-transparent bg-surface/75 hover:border-unclear/35 hover:shadow-sm'
                        }`}
                      >
                        <p>
                          <span className="font-semibold text-strong">{item.label}:</span>{' '}
                          <span className="text-muted">“{item.quote}”</span>
                        </p>
                        <p className="mt-1 text-xs leading-5 text-unclear">{item.why}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-missing/20 bg-missing-bg/65 p-4">
                  <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-missing">
                    <span className="h-2 w-2 rounded-full bg-missing" />
                    Missing · {sample.missing.length}
                  </p>
                  <ul className="space-y-1.5">
                    {sample.missing.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm leading-6 text-ink/85">
                        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-missing/70" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'brief' && (
              <div className="space-y-2.5">
                {sample.brief.map((row) => (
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
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'checklist' && (
              <ul className="space-y-2.5">
                {sample.checklist.map((item) => (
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
              <ol className="space-y-2.5">
                {sample.questions.map((q, index) => (
                  <li
                    key={q.text}
                    className="flex items-start gap-3 rounded-xl border border-line bg-paper/60 px-4 py-3"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                      {index + 1}
                    </span>
                    <div>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityStyles[q.priority]}`}
                      >
                        {q.priority}
                      </span>
                      <p className="mt-1.5 text-sm leading-6 text-ink">{q.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
