import { useState } from 'react'
import {
  ChatCircleDots,
  Check,
  CheckCircle,
  Copy,
  FileText,
  Prohibit,
  WarningCircle,
} from '@phosphor-icons/react'
import { writeClipboardText } from '../clipboard'
import { sortQuestionsByPriority } from '../questionPriority'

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

function getStatusMeta(status) {
  if (status === 'approved') {
    return {
      label: 'Scope approved',
      tone: 'border-confirmed/25 bg-confirmed-bg/70',
      iconTone: 'bg-confirmed/12 text-confirmed',
      labelTone: 'text-confirmed',
      Icon: CheckCircle,
      decision: 'approved',
    }
  }
  if (status === 'rejected') {
    return {
      label: 'Scope rejected',
      tone: 'border-missing/25 bg-missing-bg/70',
      iconTone: 'bg-missing/12 text-missing',
      labelTone: 'text-missing',
      Icon: Prohibit,
      decision: 'rejected',
    }
  }
  return {
    label: 'Changes requested',
    tone: 'border-unclear/25 bg-unclear-bg/70',
    iconTone: 'bg-unclear/15 text-unclear',
    labelTone: 'text-unclear',
    Icon: WarningCircle,
    decision: 'changes_requested',
  }
}

export function ClientReviewSummary({ review, className = '' }) {
  const [copiedTarget, setCopiedTarget] = useState(null)
  const [copyError, setCopyError] = useState('')

  if (!review || !review.response) return null

  const { response, analysis } = review
  const status = review.status || response.decision
  const meta = getStatusMeta(status)
  const StatusIcon = meta.Icon
  const questions = sortQuestionsByPriority(analysis?.client_questions)
  const answers = Array.isArray(response.answers) ? response.answers : []
  const answered = answers
    .filter((item) => questions[item.index] && String(item.answer || '').trim())
    .map((item) => ({
      index: item.index,
      question: questions[item.index].question,
      answer: String(item.answer).trim(),
    }))
  const noteLabel =
    meta.decision === 'approved'
      ? 'Note to the project owner'
      : meta.decision === 'rejected'
        ? 'Reason for rejection'
        : 'Requested changes'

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

  function renderCopyButton(target, text, label) {
    const copied = copiedTarget === target
    return (
      <button
        type="button"
        onClick={() => copyText(target, text)}
        aria-label={`Copy ${label.toLowerCase()}`}
        title={`Copy ${label.toLowerCase()}`}
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-bold text-muted transition hover:border-teal/50 hover:text-teal"
      >
        {copied ? <Check size={12} weight="bold" /> : <Copy size={12} weight="bold" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    )
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div
        className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 ${meta.tone}`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.iconTone}`}
          >
            <StatusIcon size={20} weight="fill" />
          </span>
          <div>
            <p className={`text-sm font-bold ${meta.labelTone}`}>{meta.label}</p>
            <p className="mt-0.5 text-xs leading-5 text-muted">
              {response.clientName || 'Client'}
              {response.clientCompany ? ` · ${response.clientCompany}` : ''}
              {review.submittedAt ? ` · ${formatSubmittedAt(review.submittedAt)}` : ''}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            response.scopeConfirmed
              ? 'bg-confirmed/12 text-confirmed'
              : 'bg-surface text-muted ring-1 ring-line'
          }`}
        >
          <CheckCircle size={13} weight="fill" />
          {response.scopeConfirmed ? 'Scope confirmed' : 'Scope not confirmed'}
        </span>
      </div>

      {(response.scopeChanges || response.message) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {response.scopeChanges && (
            <div className="min-w-0 rounded-2xl border border-line bg-paper/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
                  <FileText size={15} className="text-unclear" />
                  Scope changes
                </p>
                {renderCopyButton('scopeChanges', response.scopeChanges, 'Scope changes')}
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-ink [overflow-wrap:anywhere]">
                {response.scopeChanges}
              </p>
            </div>
          )}
          {response.message && (
            <div
              className={`min-w-0 rounded-2xl border border-line bg-paper/70 p-4 ${
                response.scopeChanges ? '' : 'sm:col-span-2'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
                  <ChatCircleDots size={15} className="text-teal" />
                  {noteLabel}
                </p>
                {renderCopyButton('message', response.message, noteLabel)}
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-ink [overflow-wrap:anywhere]">
                {response.message}
              </p>
            </div>
          )}
        </div>
      )}

      {copyError && <p className="text-xs font-semibold text-missing">{copyError}</p>}

      {answered.length > 0 && (
        <div className="rounded-2xl border border-line bg-paper/70 p-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
            <ChatCircleDots size={16} className="text-teal" />
            Earlier question answers · {answered.length}
          </p>
          <div className="mt-3 space-y-3">
            {answered.map((item) => (
              <div key={item.index} className="rounded-xl bg-surface p-3 ring-1 ring-line">
                <p className="text-xs font-bold leading-5 text-strong">
                  {item.index + 1}. {item.question}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-ink [overflow-wrap:anywhere]">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
