import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowClockwise,
  ArrowRight,
  CaretDown,
  Check,
  CheckCircle,
  Clock,
  Copy,
  CursorClick,
  DownloadSimple,
  HandPointing,
  LockKey,
  PencilSimple,
  Plus,
  Prohibit,
  ShareNetwork,
  ShieldCheck,
  Sparkle,
  WarningCircle,
  X,
  XCircle,
} from '@phosphor-icons/react'
import { analyzeClientRequest, getClientReviewStatus } from '../api'
import { writeClipboardText } from '../clipboard'
import { MAX_CHAT_NAME_CHARS, MAX_REQUEST_CHARS } from '../constants'
import { priorityStyles } from '../data/samples'
import { downloadChecklist, downloadDraftBrief, getDraftBriefRows } from '../draftBrief'
import { sortQuestionsByPriority } from '../questionPriority'
import { useCaptchaConfig } from '../captcha'
import CaptchaWidget from './CaptchaWidget'
import ShareReviewDialog from './ShareReviewDialog'

// The tabs map directly to the structured sections returned by /api/analyze/.
const tabs = [
  { id: 'review', label: 'Review' },
  { id: 'brief', label: 'Draft Brief' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'questions', label: 'Questions' },
]

const MAX_TOTAL_CHARS = MAX_REQUEST_CHARS
const APPROVAL_TOUR_STORAGE_KEY = 'briefready_approval_tour_seen_v1'

function hasSeenApprovalTour() {
  try {
    return window.localStorage.getItem(APPROVAL_TOUR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function markApprovalTourSeen() {
  try {
    window.localStorage.setItem(APPROVAL_TOUR_STORAGE_KEY, '1')
  } catch {
    // Storage can be unavailable in private or restricted browser modes.
  }
}

const EXPORT_FORMATS = [
  { format: 'pdf', label: 'PDF', extension: '.pdf' },
  { format: 'md', label: 'Markdown', extension: '.md' },
  { format: 'docx', label: 'Word', extension: '.docx' },
  { format: 'txt', label: 'Plain text', extension: '.txt' },
]

function defaultChatName(messages) {
  const firstText =
    messages.find((message) => typeof message?.text === 'string' && message.text.trim())?.text ||
    ''
  const collapsed = firstText.split(/\s+/).join(' ')
  if (collapsed.length <= MAX_CHAT_NAME_CHARS) return collapsed
  return `${collapsed.slice(0, MAX_CHAT_NAME_CHARS - 1).trimEnd()}…`
}

function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="paper-grid absolute inset-x-0 top-0 h-[360px] opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="absolute -right-32 top-24 h-[420px] w-[420px] rounded-full bg-glow-teal blur-3xl opacity-55" />
      <div className="absolute -left-24 top-64 h-[300px] w-[300px] rounded-full bg-glow-amber blur-3xl opacity-45" />
    </div>
  )
}

function formatCreatedAt(isoDate) {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return 'Just now'
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

// Render the original message while preserving exact casing from the source,
// even though quote lookup is case-insensitive.
function TextWithHighlight({ text, quote }) {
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

function buildQuestionsCopyText(questions, selectedIndexes) {
  return questions
    .map((question, index) => ({ question, index }))
    .filter(({ index }) => selectedIndexes.has(index))
    .map(({ question, index }) => `${index + 1}. ${question.question}`)
    .join('\n')
}

// Build plain-text clipboard output for the active analysis tab.
function buildTabCopyText(tab, analysis) {
  if (tab === 'brief') {
    return getDraftBriefRows(analysis.draft_brief)
      .map((row) => `${row.label}: ${row.value}`)
      .join('\n')
  }
  if (tab === 'checklist') {
    return analysis.deliverables_checklist
      .map(
        (item) =>
          `- ${item.item}${item.status === 'Confirmed' ? '' : ' [To be confirmed]'}`,
      )
      .join('\n')
  }
  if (tab === 'questions') {
    return sortQuestionsByPriority(analysis.client_questions)
      .map((question, index) => `${index + 1}. ${question.question}`)
      .join('\n')
  }

  const confirmed = analysis.confirmed_requirements
    .map((item) => `- [${item.category}] ${item.requirement}: "${item.quote}"`)
    .join('\n')
  const unclear = analysis.unclear_items
    .map(
      (item) =>
        `- "${item.vague_phrase}" — ${item.why_unclear} Risk: ${item.project_specific_risk}`,
    )
    .join('\n')
  const missing = analysis.missing_decisions_and_doubts
    .map((item) => `- [${item.category}] ${item.topic}: ${item.why_it_matters}`)
    .join('\n')
  return `PROJECT TYPE\n${analysis.project_type_detected}\n\nCONFIRMED\n${
    confirmed || '- None'
  }\n\nUNCLEAR\n${unclear || '- None'}\n\nMISSING\n${missing || '- None'}`
}

// Each client wording is shown in its own timestamped box and can be edited
// inline. Saving triggers a fresh analysis through the parent's message state.
function MessageBox({ message, index, activeQuote, maxLength, onSave }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.text)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    if (!editing) setDraft(message.text)
  }, [message.text, editing])

  function beginEditing() {
    setDraft(message.text)
    setEditError('')
    setEditing(true)
  }

  function cancelEditing() {
    setDraft(message.text)
    setEditError('')
    setEditing(false)
  }

  function saveEdit() {
    const cleanedDraft = draft.trim()
    if (!cleanedDraft) {
      setEditError('Message cannot be empty.')
      return
    }
    if (cleanedDraft.length > maxLength) {
      setEditError(`Keep this message within ${maxLength.toLocaleString()} characters.`)
      return
    }
    if (cleanedDraft !== message.text) onSave(message.id, cleanedDraft)
    setEditing(false)
    setEditError('')
  }

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 soft-shadow">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Message {index + 1}
          </p>
          <p className="mt-1 text-[11px] font-medium text-muted/80">
            Created {formatCreatedAt(message.createdAt)}
          </p>
        </div>

        {editing ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelEditing}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-muted transition hover:text-strong"
            >
              <X size={13} weight="bold" />
              Cancel
            </button>
            <button
              type="button"
              onClick={saveEdit}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-primary-hover"
            >
              <Check size={13} weight="bold" />
              Save
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={beginEditing}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-strong transition hover:border-teal/50 hover:bg-soft"
          >
            <PencilSimple size={13} />
            Edit
          </button>
        )}
      </div>

      {editing ? (
        <>
          <textarea
            value={draft}
            maxLength={Math.max(1, maxLength)}
            onChange={(event) => {
              setDraft(event.target.value)
              if (editError) setEditError('')
            }}
            rows={5}
            aria-label={`Edit message ${index + 1}`}
            className="mt-3 w-full resize-y rounded-xl border border-teal/40 bg-paper/70 p-3.5 text-sm leading-6 text-ink outline-none focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
            <span className={editError ? 'font-semibold text-missing' : ''}>
              {editError || 'Saving re-runs the review with this update.'}
            </span>
            <span>
              {draft.length.toLocaleString()} / {Math.max(1, maxLength).toLocaleString()}
            </span>
          </div>
        </>
      ) : (
        <blockquote className="mt-3 rounded-xl rounded-tl-sm border border-line bg-paper/70 p-4 text-sm leading-7 text-ink">
          <TextWithHighlight text={message.text} quote={activeQuote} />
        </blockquote>
      )}
    </article>
  )
}

// Step 2 of the product flow: keep a timeline of client messages on the left
// and the source-grounded review on the right.
export default function ReviewPage({
  sessionId,
  messages,
  sessionReady,
  sessionError,
  user,
  captchaToken = '',
  onCaptchaTokenChange,
  chatName,
  analysisRecord,
  autosaveStatus,
  autosaveError,
  onOpenAuth,
  onAddMessage,
  onEditMessage,
  onChatNameChange,
  onAnalysisChange,
  onStartNew,
}) {
  const safeMessages = Array.isArray(messages) ? messages : []
  const combinedText = useMemo(
    () => safeMessages.map((message) => message.text.trim()).filter(Boolean).join('\n\n'),
    [safeMessages],
  )
  const hasMessages = safeMessages.length > 0 && combinedText.length > 0
  const analysis = analysisRecord?.analysis ?? null
  const analysisMatches = Boolean(analysis) && analysisRecord?.text === combinedText
  const hasResult = Boolean(analysis)

  const [loading, setLoading] = useState(Boolean(hasMessages) && !analysisMatches)
  const [error, setError] = useState('')
  const [retryNonce, setRetryNonce] = useState(0)
  const { config: captchaConfig, error: captchaConfigError } = useCaptchaConfig()
  const captchaRequired = !user && captchaConfig?.enabled === true
  const [activeTab, setActiveTab] = useState('review')
  const [activeQuote, setActiveQuote] = useState(null)
  const [copiedTarget, setCopiedTarget] = useState(null)
  const [showAddMessage, setShowAddMessage] = useState(false)
  const [newMessage, setNewMessage] = useState('')
  const [addError, setAddError] = useState('')
  const [selectedQuestions, setSelectedQuestions] = useState(() => new Set())
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exportingFormat, setExportingFormat] = useState(null)
  const [exportError, setExportError] = useState('')
  const [shareOpen, setShareOpen] = useState(false)
  const [approvalStatus, setApprovalStatus] = useState(null)
  const [approvalStatusLoaded, setApprovalStatusLoaded] = useState(false)
  const [showApprovalTour, setShowApprovalTour] = useState(false)
  const exportMenuRef = useRef(null)
  const messagesScrollRef = useRef(null)

  const clientQuestions = sortQuestionsByPriority(analysis?.client_questions)
  const allQuestionsSelected =
    clientQuestions.length > 0 && selectedQuestions.size === clientQuestions.length
  const projectTitle = String(
    chatName || analysis?.project_name || analysis?.project_type_detected || 'Untitled project',
  ).trim()

  const remainingForNewMessage = Math.max(
    0,
    MAX_TOTAL_CHARS - combinedText.length - (safeMessages.length ? 2 : 0),
  )

  useEffect(() => {
    setActiveQuote(null)
    setCopiedTarget(null)
  }, [combinedText])

  useEffect(() => {
    if (!hasResult || !sessionId) {
      setApprovalStatus(null)
      setApprovalStatusLoaded(false)
      return undefined
    }
    let active = true
    async function loadApprovalStatus() {
      try {
        const latest = await getClientReviewStatus(sessionId)
        if (active) setApprovalStatus(latest?.status || null)
      } catch {
        // A status lookup failure should never interrupt the review workspace.
      } finally {
        if (active) setApprovalStatusLoaded(true)
      }
    }
    loadApprovalStatus()
    function handleVisibility() {
      if (document.visibilityState !== 'hidden') loadApprovalStatus()
    }
    window.addEventListener('focus', loadApprovalStatus)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      active = false
      window.removeEventListener('focus', loadApprovalStatus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [hasResult, sessionId])

  useEffect(() => {
    if (!hasResult || !sessionId || approvalStatus !== 'pending') return undefined
    const timer = window.setInterval(async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const latest = await getClientReviewStatus(sessionId)
        setApprovalStatus(latest?.status || null)
      } catch {
        // Keep the last known status until the next poll or focus.
      }
    }, 10000)
    return () => window.clearInterval(timer)
  }, [hasResult, sessionId, approvalStatus])

  useEffect(() => {
    setSelectedQuestions(new Set())
    setExportError('')
    setExportMenuOpen(false)
  }, [analysis, clientQuestions.length])

  useEffect(() => {
    setExportMenuOpen(false)
    setExportError('')
  }, [activeTab])

  // Keep the hovered quote visible inside the original client message box,
  // even when the message is long or there are several message cards.
  useEffect(() => {
    if (!activeQuote) return
    const container = messagesScrollRef.current
    if (!container) return
    const quote = activeQuote.trim().toLowerCase()
    const marks = Array.from(container.querySelectorAll('mark.quote-mark-active'))
    if (marks.length === 0) return
    const mark =
      marks.find((node) => node.textContent.trim().toLowerCase() === quote) ||
      marks[marks.length - 1]
    if (!mark) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    mark.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'nearest',
    })
  }, [activeQuote])

  useEffect(() => {
    if (!exportMenuOpen) return undefined
    function handlePointerDown(event) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
        setExportMenuOpen(false)
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setExportMenuOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [exportMenuOpen])

  // Skip the model call whenever the stored analysis already matches the wording.
  // Otherwise keep the previous analysis visible while the updated one loads.
  useEffect(() => {
    if (!hasMessages) {
      setLoading(false)
      setError('')
      return undefined
    }
    if (analysisMatches) {
      setLoading(false)
      setError('')
      return undefined
    }
    if (!user && !captchaConfig) {
      setLoading(!captchaConfigError)
      setError(captchaConfigError || '')
      return undefined
    }
    if (captchaRequired && !captchaToken) {
      setLoading(false)
      setError('Complete the security check to run this review.')
      return undefined
    }

    let active = true
    setLoading(true)
    setError('')

    analyzeClientRequest(combinedText, {
      captchaToken: captchaRequired ? captchaToken : undefined,
    })
      .then((result) => {
        if (!active) return
        if (!user) onCaptchaTokenChange?.('')
        onAnalysisChange({ text: combinedText, analysis: result })
        setLoading(false)
      })
      .catch((requestError) => {
        if (!active) return
        if (!user) onCaptchaTokenChange?.('')
        setError(
          requestError?.message ||
            'The analysis service could not complete this request. Please try again.',
        )
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [
    combinedText,
    hasMessages,
    analysisMatches,
    retryNonce,
    user,
    captchaToken,
    captchaConfig,
    captchaConfigError,
    captchaRequired,
    onAnalysisChange,
    onCaptchaTokenChange,
  ])

  async function copyToClipboard(target, text) {
    const copied = await writeClipboardText(text)
    if (!copied) return
    setCopiedTarget(target)
    window.setTimeout(() => setCopiedTarget(null), 1800)
  }

  function toggleQuestionSelection(index) {
    setSelectedQuestions((current) => {
      const next = new Set(current)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  function toggleAllQuestions() {
    setSelectedQuestions(
      allQuestionsSelected ? new Set() : new Set(clientQuestions.map((_, index) => index)),
    )
  }

  async function handleExport(format) {
    setExportMenuOpen(false)
    setExportError('')
    setExportingFormat(format)
    try {
      if (activeTab === 'checklist') {
        await downloadChecklist(format, { analysis, projectName: projectTitle })
      } else {
        await downloadDraftBrief(format, { analysis, projectName: projectTitle })
      }
    } catch (exportFailure) {
      setExportError(
        exportFailure?.message ||
          `Could not export this ${activeTab === 'checklist' ? 'checklist' : 'draft brief'}.`,
      )
    } finally {
      setExportingFormat(null)
    }
  }

  function handleAddMessageSubmit(event) {
    event.preventDefault()
    const cleanedMessage = newMessage.trim()
    if (!cleanedMessage) {
      setAddError('Paste the client’s message before adding.')
      return
    }
    if (cleanedMessage.length > remainingForNewMessage) {
      setAddError(
        `You can add up to ${remainingForNewMessage.toLocaleString()} more characters.`,
      )
      return
    }

    onAddMessage(cleanedMessage)
    setNewMessage('')
    setAddError('')
    setShowAddMessage(false)
  }

  const approvalButton = (() => {
    if (approvalStatus === 'approved') {
      return {
        label: 'Approved',
        title: 'Client approved this scope. Open to view details or export the approved brief.',
        Icon: CheckCircle,
        iconWeight: 'fill',
        tone: 'border border-confirmed/30 bg-confirmed-bg text-confirmed hover:border-confirmed/60',
      }
    }
    if (approvalStatus === 'changes_requested') {
      return {
        label: 'Changes requested',
        title: 'Client requested changes. Open to review their feedback.',
        Icon: WarningCircle,
        iconWeight: 'fill',
        tone: 'border border-unclear/30 bg-unclear-bg text-unclear hover:border-unclear/60',
      }
    }
    if (approvalStatus === 'rejected') {
      return {
        label: 'Rejected',
        title: 'Client rejected this scope. Open to review their feedback.',
        Icon: XCircle,
        iconWeight: 'fill',
        tone: 'border border-missing/30 bg-missing-bg text-missing hover:border-missing/60',
      }
    }
    if (approvalStatus === 'cancelled') {
      return {
        label: 'Request cancelled',
        title: 'You cancelled this approval request. Open to create a new request.',
        Icon: Prohibit,
        iconWeight: 'bold',
        tone: 'border border-line bg-soft text-muted hover:border-strong/30',
      }
    }
    if (approvalStatus === 'pending') {
      return {
        label: 'Approval pending',
        title: 'Waiting for your client to respond. Open to view or copy the approval link.',
        Icon: Clock,
        iconWeight: 'bold',
        tone: 'border border-unclear/30 bg-unclear-bg text-unclear hover:border-unclear/60',
      }
    }
    return {
      label: 'Request final approval',
      title: 'Send this final scope to your client for approval',
      Icon: ShareNetwork,
      iconWeight: 'bold',
      tone: 'bg-teal-solid text-white hover:bg-teal',
    }
  })()

  const isUpdating = Boolean(analysis) && loading
  const showInitialLoading = !analysis && loading
  const showBlockingError = !analysis && Boolean(error) && !loading
  const showStaleError = Boolean(analysis) && Boolean(error) && !loading
  const showGuestCaptcha =
    captchaRequired && hasMessages && !analysisMatches && !loading && !captchaToken
  const ApprovalIcon = approvalButton.Icon

  const briefProgress = useMemo(() => {
    if (!analysis) return { total: 0, cleared: 0 }
    const rows = getDraftBriefRows(analysis.draft_brief)
    return {
      total: rows.length,
      cleared: rows.filter((row) => !row.pending).length,
    }
  }, [analysis])
  const briefMostlyCleared =
    briefProgress.total > 0 && briefProgress.cleared / briefProgress.total >= 0.75

  function dismissApprovalTour() {
    markApprovalTourSeen()
    setShowApprovalTour(false)
  }

  function openApprovalDialog() {
    markApprovalTourSeen()
    setShowApprovalTour(false)
    setShareOpen(true)
  }

  useEffect(() => {
    if (!hasResult || !analysis || hasSeenApprovalTour()) {
      setShowApprovalTour(false)
      return undefined
    }
    if (loading || isUpdating || !briefMostlyCleared || !approvalStatusLoaded) {
      setShowApprovalTour(false)
      return undefined
    }
    if (approvalStatus !== null) {
      setShowApprovalTour(false)
      return undefined
    }
    const timer = window.setTimeout(() => setShowApprovalTour(true), 900)
    return () => window.clearTimeout(timer)
  }, [
    hasResult,
    analysis,
    loading,
    isUpdating,
    briefMostlyCleared,
    approvalStatusLoaded,
    approvalStatus,
  ])

  if (!sessionReady) {
    return (
      <section className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
        <Backdrop />
        <div className="relative mx-auto max-w-2xl px-5 sm:px-8">
          <div className="rounded-[28px] border border-line bg-surface p-8 text-center soft-shadow sm:p-10">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal/10 text-teal">
              <Sparkle size={22} weight="fill" />
            </span>
            <h1 className="mt-5 font-display text-3xl font-semibold tracking-[-0.025em] text-strong sm:text-4xl">
              Restoring your review…
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
              Loading the temporary client messages from your review session.
            </p>
          </div>
        </div>
      </section>
    )
  }

  if (!hasMessages) {
    return (
      <section className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
        <Backdrop />
        <div className="relative mx-auto max-w-2xl px-5 sm:px-8">
          <div className="rounded-[28px] border border-line bg-surface p-8 text-center soft-shadow sm:p-10">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal/10 text-teal">
              <Sparkle size={22} weight="fill" />
            </span>
            <h1 className="mt-5 font-display text-3xl font-semibold tracking-[-0.025em] text-strong sm:text-4xl">
              No client message yet.
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
              Paste a client message to start a review.
            </p>
            <button
              type="button"
              onClick={onStartNew}
              className="group mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-white transition hover:bg-primary-hover"
            >
              Paste a request
              <ArrowRight
                size={17}
                weight="bold"
                className="transition-transform group-hover:translate-x-0.5"
              />
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="relative overflow-hidden pb-16 pt-28 sm:pt-32 lg:flex lg:h-screen lg:flex-col lg:pb-5 lg:pt-[90px]">
      <Backdrop />

      <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 sm:px-8 lg:min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-teal/20 bg-surface/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal shadow-sm backdrop-blur">
              <Sparkle size={13} weight="fill" />
              Review
            </div>
            <label className="relative flex min-w-0 flex-1 items-center">
              <span className="sr-only">Project name</span>
              <PencilSimple
                size={14}
                className="pointer-events-none absolute left-3 text-muted"
              />
              <input
                type="text"
                aria-label="Project name"
                value={chatName}
                maxLength={MAX_CHAT_NAME_CHARS}
                onChange={(event) => onChatNameChange(event.target.value)}
                onBlur={() => {
                  if (!chatName.trim()) {
                    onChatNameChange(
                      analysis?.project_name || defaultChatName(safeMessages),
                      true,
                    )
                  }
                }}
                placeholder="Name this project"
                className="w-full max-w-xl truncate rounded-full border border-line bg-surface/85 py-2 pl-8 pr-3.5 text-sm font-bold text-strong outline-none transition placeholder:text-muted/60 focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasResult && (
              <div className="relative">
                <button
                  type="button"
                  onClick={openApprovalDialog}
                  disabled={isUpdating}
                  title={
                    isUpdating
                      ? 'Wait for the updated review before updating the approval status.'
                      : approvalButton.title
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${approvalButton.tone} ${
                    showApprovalTour ? 'approval-tour-target' : ''
                  }`}
                >
                  <ApprovalIcon size={14} weight={approvalButton.iconWeight} />
                  {approvalButton.label}
                </button>

                {showApprovalTour && (
                  <div
                    role="dialog"
                    aria-label="Try the final approval request"
                    className="approval-tour-card absolute left-0 top-full z-40 mt-4 w-[min(23rem,calc(100vw-2.5rem))] rounded-2xl border border-teal/30 bg-surface p-4 text-left shadow-2xl sm:left-auto sm:right-0"
                  >
                    <span className="approval-tour-pointer" aria-hidden="true">
                      <CursorClick size={24} weight="fill" />
                    </span>

                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal/10 text-teal">
                          <HandPointing size={18} weight="fill" />
                        </span>
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal">
                            Final approval request
                          </p>
                          <p className="mt-1 text-sm font-bold leading-5 text-strong">
                            Your draft brief is ready to send
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={dismissApprovalTour}
                        aria-label="Dismiss final approval tip"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-soft hover:text-strong"
                      >
                        <X size={14} weight="bold" />
                      </button>
                    </div>

                    <p className="mt-3 text-xs leading-5 text-muted">
                      Share this final scope with your client through a private link. They can{' '}
                      <span className="font-semibold text-strong">approve</span>,{' '}
                      <span className="font-semibold text-strong">request changes</span>, or{' '}
                      <span className="font-semibold text-strong">reject</span> — and their
                      decision appears right here.
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={openApprovalDialog}
                        className="inline-flex items-center gap-1.5 rounded-full bg-teal-solid px-4 py-2 text-xs font-bold text-white transition hover:bg-teal"
                      >
                        <ShareNetwork size={14} weight="bold" />
                        Try final approval
                      </button>
                      <button
                        type="button"
                        onClick={dismissApprovalTour}
                        className="rounded-full px-3 py-2 text-xs font-bold text-muted transition hover:bg-soft hover:text-strong"
                      >
                        Maybe later
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <span
              role="status"
              aria-label="Autosave status"
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold ${
                autosaveStatus === 'error'
                  ? 'border-missing/25 bg-missing-bg text-missing'
                  : autosaveStatus === 'saving'
                    ? 'border-line bg-surface text-muted'
                    : 'border-confirmed/25 bg-confirmed-bg text-confirmed'
              }`}
            >
              {autosaveStatus === 'saving' ? (
                <ArrowClockwise size={14} weight="bold" className="animate-spin" />
              ) : autosaveStatus === 'error' ? (
                <WarningCircle size={14} weight="fill" />
              ) : (
                <Check size={14} weight="bold" />
              )}
              {autosaveStatus === 'saving'
                ? 'Saving…'
                : autosaveStatus === 'error'
                  ? 'Autosave failed'
                  : user
                    ? 'Saved to your chats'
                    : 'Saved in this session'}
            </span>
            {!user && (
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-strong transition hover:border-teal/50 hover:bg-soft"
              >
                <LockKey size={14} />
                Sign in to keep chats
              </button>
            )}
          </div>
        </div>

        {hasResult && (
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue/20 bg-blue-tint/70 px-3 py-1.5 text-xs font-semibold text-blue">
              Project
              <span className="font-bold text-strong">{analysis.project_type_detected}</span>
            </span>
            {[
              {
                label: 'Confirmed',
                count: analysis.confirmed_requirements.length,
                dot: 'bg-confirmed',
              },
              { label: 'Unclear', count: analysis.unclear_items.length, dot: 'bg-unclear' },
              {
                label: 'Missing',
                count: analysis.missing_decisions_and_doubts.length,
                dot: 'bg-missing',
              },
              { label: 'Questions', count: clientQuestions.length, dot: 'bg-teal' },
            ].map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/85 px-3 py-1.5 text-xs font-semibold text-muted"
              >
                <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                {item.label}
                <span className="font-bold text-strong">{item.count}</span>
              </span>
            ))}
          </div>
        )}

        {sessionError && (
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-unclear/20 bg-unclear-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-unclear">
            <WarningCircle size={16} className="mt-0.5 shrink-0" />
            {sessionError}
          </p>
        )}

        {autosaveError && (
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
            <WarningCircle size={16} className="mt-0.5 shrink-0" />
            {autosaveError}
          </p>
        )}

        <div className="mt-6 grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[0.9fr_1.1fr] lg:items-stretch">
          <div className="flex min-h-0 flex-col rounded-[28px] border border-line bg-paper/70 p-4 sm:p-5 lg:overflow-hidden">
            <div className="shrink-0 px-1">
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-muted">
                Original client messages
              </p>
              <p className="mt-1 text-xs text-muted/80">
                {safeMessages.length} message{safeMessages.length === 1 ? '' : 's'} · timestamped
              </p>
            </div>

            <div
              ref={messagesScrollRef}
              className="review-scroll mt-4 min-h-0 space-y-3 lg:flex-1 lg:overflow-y-auto lg:pr-1"
            >
              {safeMessages.map((message, index) => {
                const maxLength = Math.max(
                  1,
                  MAX_TOTAL_CHARS - (combinedText.length - message.text.length),
                )
                return (
                  <MessageBox
                    key={message.id}
                    message={message}
                    index={index}
                    activeQuote={activeQuote}
                    maxLength={maxLength}
                    onSave={onEditMessage}
                  />
                )
              })}
            </div>

            <div className="mt-4 shrink-0">
              {showAddMessage ? (
                <form
                  onSubmit={handleAddMessageSubmit}
                  className="rounded-2xl border border-dashed border-teal/35 bg-teal-tint p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="new-client-message"
                      className="text-xs font-bold uppercase tracking-[0.13em] text-teal"
                    >
                      New client message
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMessage(false)
                        setNewMessage('')
                        setAddError('')
                      }}
                      aria-label="Cancel adding message"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-strong"
                    >
                      <X size={16} weight="bold" />
                    </button>
                  </div>

                  <textarea
                    id="new-client-message"
                    value={newMessage}
                    maxLength={remainingForNewMessage}
                    disabled={remainingForNewMessage === 0}
                    onChange={(event) => {
                      setNewMessage(event.target.value)
                      if (addError) setAddError('')
                    }}
                    rows={4}
                    placeholder="Paste a follow-up client message or clarification…"
                    className="mt-3 w-full resize-y rounded-xl border border-line bg-surface p-3.5 text-sm leading-6 text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:ring-2 focus:ring-teal/15 disabled:cursor-not-allowed disabled:bg-soft"
                  />

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-muted">
                      {remainingForNewMessage > 0
                        ? `${remainingForNewMessage.toLocaleString()} characters left`
                        : 'Message limit reached'}
                    </span>
                    <button
                      type="submit"
                      disabled={remainingForNewMessage === 0}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus size={14} weight="bold" />
                      Add message
                    </button>
                  </div>

                  {addError && (
                    <p className="mt-2 text-xs font-semibold text-missing">{addError}</p>
                  )}
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMessage(true)
                    setAddError('')
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface/60 px-4 py-3.5 text-sm font-bold text-strong transition hover:border-teal/50 hover:bg-surface"
                >
                  <Plus size={16} weight="bold" />
                  Add another client message
                </button>
              )}
            </div>
          </div>

          <div className="flex min-h-0 flex-col">
            {showInitialLoading && (
              <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow sm:p-7">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal/10 text-teal">
                    <ArrowClockwise size={24} weight="bold" className="animate-spin" />
                  </span>
                  <div>
                    <p className="text-base font-bold text-strong">Reviewing client messages</p>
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
            )}

            {showBlockingError && (
              <div className="rounded-[28px] border border-missing/20 bg-surface p-6 soft-shadow sm:p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-missing-bg text-missing">
                  <WarningCircle size={22} weight="duotone" />
                </span>
                <h2 className="mt-4 font-display text-[28px] font-semibold leading-tight text-strong">
                  Analysis could not complete.
                </h2>
                <p className="mt-3 text-sm leading-6 text-muted">{error}</p>
                {showGuestCaptcha ? (
                  <div className="mt-5">
                    <CaptchaWidget
                      action="start_review"
                      onTokenChange={(token) => {
                        if (!token) return
                        onCaptchaTokenChange?.(token)
                        setError('')
                      }}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRetryNonce((value) => value + 1)}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
                  >
                    <ArrowClockwise size={17} weight="bold" />
                    Try again
                  </button>
                )}
              </div>
            )}

            {isUpdating && (
              <div
                role="status"
                className="mb-3 flex items-center gap-2.5 rounded-2xl border border-teal/25 bg-teal-tint px-4 py-3 text-xs font-semibold leading-5 text-teal"
              >
                <ArrowClockwise size={16} weight="bold" className="shrink-0 animate-spin" />
                Please wait… updating the review.
              </div>
            )}

            {showStaleError && (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-missing/20 bg-missing-bg px-4 py-3 text-xs font-semibold leading-5 text-missing"
              >
                <span className="flex items-start gap-2">
                  <WarningCircle size={16} className="mt-0.5 shrink-0" />
                  Could not update the review: {error}
                </span>
                {!showGuestCaptcha && (
                  <button
                    type="button"
                    onClick={() => setRetryNonce((value) => value + 1)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[11px] font-bold text-strong ring-1 ring-line transition hover:ring-teal/40"
                  >
                    <ArrowClockwise size={13} weight="bold" />
                    Try again
                  </button>
                )}
              </div>
            )}

            {showGuestCaptcha && hasResult && (
              <div className="mb-3 rounded-2xl border border-teal/25 bg-surface px-4 py-3.5 soft-shadow">
                <CaptchaWidget
                  action="start_review"
                  onTokenChange={(token) => {
                    if (!token) return
                    onCaptchaTokenChange?.(token)
                    setError('')
                  }}
                />
              </div>
            )}

            {hasResult && (
              <div className="flex min-h-0 flex-col overflow-hidden rounded-[28px] border border-line bg-surface soft-shadow-lg lg:flex-1">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-soft/70 px-5 py-3.5 sm:px-6">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-confirmed status-pulse" />
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                      Client wording vs analysis
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-[11px] font-semibold text-confirmed ring-1 ring-confirmed/20">
                      <ShieldCheck size={13} weight="fill" />
                      Quotes verified
                    </span>
                    <span
                      title="Hover or focus a finding to highlight the client’s original wording"
                      className="rounded-full bg-surface px-3 py-1 text-[11px] font-semibold text-strong ring-1 ring-line"
                    >
                      Hover to trace wording
                    </span>
                  </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col p-5 sm:p-6">
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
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
                              ? 'bg-surface text-strong shadow-sm'
                              : 'text-muted hover:text-strong'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    {activeTab === 'questions' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-muted">
                          {selectedQuestions.size} selected
                        </span>
                        <button
                          type="button"
                          disabled={selectedQuestions.size === 0}
                          onClick={() =>
                            copyToClipboard(
                              'selected-questions',
                              buildQuestionsCopyText(clientQuestions, selectedQuestions),
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-bold text-strong transition hover:border-teal hover:text-teal disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {copiedTarget === 'selected-questions' ? (
                            <Check size={15} weight="bold" />
                          ) : (
                            <Copy size={15} />
                          )}
                          {copiedTarget === 'selected-questions' ? 'Copied' : 'Copy selected'}
                        </button>
                      </div>
                    ) : activeTab === 'brief' || activeTab === 'checklist' ? (
                      <div
                        ref={exportMenuRef}
                        className="relative flex flex-wrap items-center gap-2"
                      >
                        {exportError && (
                          <span role="alert" className="text-[11px] font-semibold text-missing">
                            {exportError}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-haspopup="menu"
                          aria-expanded={exportMenuOpen}
                          aria-label={
                            activeTab === 'checklist' ? 'Export checklist' : 'Export draft brief'
                          }
                          disabled={Boolean(exportingFormat)}
                          onClick={() => setExportMenuOpen((open) => !open)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-bold text-strong transition hover:border-teal hover:text-teal disabled:cursor-wait disabled:opacity-60"
                        >
                          {exportingFormat ? (
                            <ArrowClockwise size={15} weight="bold" className="animate-spin" />
                          ) : (
                            <DownloadSimple size={15} weight="bold" />
                          )}
                          {exportingFormat ? 'Exporting…' : 'Export'}
                          <CaretDown size={12} weight="bold" />
                        </button>
                        {exportMenuOpen && (
                          <div
                            role="menu"
                            aria-label="Export formats"
                            className="absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
                          >
                            {EXPORT_FORMATS.map((option) => (
                              <button
                                key={option.format}
                                type="button"
                                role="menuitem"
                                onClick={() => handleExport(option.format)}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold text-strong transition hover:bg-soft hover:text-teal"
                              >
                                {option.label}
                                <span className="text-[10px] font-semibold uppercase text-muted">
                                  {option.extension}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard('tab', buildTabCopyText(activeTab, analysis))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-bold text-strong transition hover:border-teal hover:text-teal"
                      >
                        {copiedTarget === 'tab' ? (
                          <Check size={15} weight="bold" />
                        ) : (
                          <Copy size={15} />
                        )}
                        {copiedTarget === 'tab' ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>

                  <div key={`${combinedText.slice(0, 24)}-${activeTab}`} className="tab-panel-enter review-scroll mt-5 min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
                    {activeTab === 'review' && (
                      <div className="space-y-3">
                        <div className="rounded-2xl border border-confirmed/20 bg-confirmed-bg/60 p-4">
                          <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-confirmed">
                            <span className="h-2 w-2 rounded-full bg-confirmed" />
                            Confirmed · {analysis.confirmed_requirements.length}
                          </p>
                          {analysis.confirmed_requirements.length > 0 ? (
                            <div className="space-y-2">
                              {analysis.confirmed_requirements.map((item) => (
                                <div
                                  key={`${item.category}-${item.requirement}-${item.quote}`}
                                  tabIndex={0}
                                  onMouseEnter={() => setActiveQuote(item.quote)}
                                  onMouseLeave={() =>
                                    setActiveQuote((current) =>
                                      current === item.quote ? null : current,
                                    )
                                  }
                                  onFocus={() => setActiveQuote(item.quote)}
                                  onBlur={() =>
                                    setActiveQuote((current) =>
                                      current === item.quote ? null : current,
                                    )
                                  }
                                  className={`block w-full cursor-default rounded-xl border px-3 py-2.5 text-left text-sm transition focus:outline-none focus:ring-2 focus:ring-confirmed/25 ${
                                    activeQuote === item.quote
                                      ? 'border-confirmed bg-surface shadow-sm'
                                      : 'border-transparent bg-surface/75 hover:border-confirmed/35'
                                  }`}
                                >
                                  <span className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-confirmed/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-confirmed">
                                      {item.category}
                                    </span>
                                    <span className="font-semibold text-strong">
                                      {item.requirement}
                                    </span>
                                  </span>
                                  <span className="mt-1 block text-xs leading-5 text-muted">
                                    “{item.quote}”
                                  </span>
                                </div>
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
                            Unclear · {analysis.unclear_items.length}
                          </p>
                          {analysis.unclear_items.length > 0 ? (
                            <div className="space-y-2">
                              {analysis.unclear_items.map((item) => (
                                <div
                                  key={`${item.vague_phrase}-${item.why_unclear}`}
                                  tabIndex={0}
                                  onMouseEnter={() => setActiveQuote(item.vague_phrase)}
                                  onMouseLeave={() =>
                                    setActiveQuote((current) =>
                                      current === item.vague_phrase ? null : current,
                                    )
                                  }
                                  onFocus={() => setActiveQuote(item.vague_phrase)}
                                  onBlur={() =>
                                    setActiveQuote((current) =>
                                      current === item.vague_phrase ? null : current,
                                    )
                                  }
                                  className={`block w-full cursor-default rounded-xl border px-3 py-2.5 text-left text-sm transition focus:outline-none focus:ring-2 focus:ring-unclear/25 ${
                                    activeQuote === item.vague_phrase
                                      ? 'border-unclear bg-surface shadow-sm'
                                      : 'border-transparent bg-surface/75 hover:border-unclear/35'
                                  }`}
                                >
                                  <p className="font-semibold text-strong">
                                    “{item.vague_phrase}”
                                  </p>
                                  <p className="mt-1 text-xs leading-5 text-unclear">
                                    {item.why_unclear}
                                  </p>
                                  <p className="mt-1 text-[11px] leading-5 text-muted">
                                    <span className="font-semibold text-missing">Risk:</span>{' '}
                                    {item.project_specific_risk}
                                  </p>
                                </div>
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
                            Missing · {analysis.missing_decisions_and_doubts.length}
                          </p>
                          {analysis.missing_decisions_and_doubts.length > 0 ? (
                            <ul className="space-y-2">
                              {analysis.missing_decisions_and_doubts.map((item) => (
                                <li
                                  key={`${item.category}-${item.topic}`}
                                  className="rounded-xl bg-surface/50 px-3 py-2.5"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-missing/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-missing">
                                      {item.category}
                                    </span>
                                    <span className="text-sm font-semibold text-strong">
                                      {item.topic}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs leading-5 text-ink/75">
                                    {item.why_it_matters}
                                  </p>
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
                        {getDraftBriefRows(analysis.draft_brief).map((row) => (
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
                        {analysis.deliverables_checklist.map((item) => {
                          const pending = item.status !== 'Confirmed'
                          return (
                            <li
                              key={item.item}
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
                    )}

                    {activeTab === 'questions' && (
                      <div className="space-y-2.5">
                        {clientQuestions.length > 0 ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft/70 px-3 py-2">
                              <button
                                type="button"
                                onClick={toggleAllQuestions}
                                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-strong transition hover:border-teal/50 hover:text-teal"
                              >
                                {allQuestionsSelected ? 'Clear all' : 'Select all'}
                              </button>
                              <span className="text-[11px] font-semibold text-muted">
                                {selectedQuestions.size} of {clientQuestions.length} selected
                              </span>
                            </div>

                            {clientQuestions.map((question, index) => {
                              const copyTarget = `question-${index}`
                              const selected = selectedQuestions.has(index)
                              return (
                                <div
                                  key={question.question}
                                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 transition ${
                                    selected
                                      ? 'border-teal/35 bg-teal-tint/45'
                                      : 'border-line bg-paper/60'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleQuestionSelection(index)}
                                    aria-pressed={selected}
                                    aria-label={`${selected ? 'Unselect' : 'Select'} question ${index + 1}`}
                                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition ${
                                      selected
                                        ? 'bg-teal-solid text-white ring-2 ring-teal/25'
                                        : 'bg-primary text-white hover:bg-primary/85'
                                    }`}
                                  >
                                    {selected ? (
                                      <Check size={13} weight="bold" />
                                    ) : (
                                      index + 1
                                    )}
                                  </button>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityStyles[question.priority]}`}
                                      >
                                        {question.priority}
                                      </span>
                                    </div>
                                    <p className="mt-1.5 text-sm leading-6 text-ink">
                                      {question.question}
                                    </p>
                                    <p className="mt-1 text-[11px] leading-5 text-muted">
                                      Resolves: {question.resolves}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(copyTarget, question.question)}
                                    aria-label={`Copy question ${index + 1}`}
                                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-strong transition hover:border-teal hover:text-teal"
                                  >
                                    {copiedTarget === copyTarget ? (
                                      <Check size={13} weight="bold" />
                                    ) : (
                                      <Copy size={13} />
                                    )}
                                    {copiedTarget === copyTarget ? 'Copied' : 'Copy'}
                                  </button>
                                </div>
                              )
                            })}
                          </>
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
            )}
          </div>
        </div>
      </div>

      {hasResult && (
        <ShareReviewDialog
          open={shareOpen}
          onClose={() => {
            setShareOpen(false)
            // Refresh status when the dialog closes in case the client responded.
            getClientReviewStatus(sessionId)
              .then((latest) => setApprovalStatus(latest?.status || null))
              .catch(() => {})
          }}
          sessionId={sessionId}
          projectName={projectTitle}
          analysis={analysis}
          onReviewChange={(nextReview) => setApprovalStatus(nextReview?.status || null)}
          isSignedIn={Boolean(user)}
        />
      )}
    </section>
  )
}
