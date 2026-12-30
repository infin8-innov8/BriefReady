import {
  ChatCircleDots,
  CheckCircle,
  Clock,
  FileText,
  WarningCircle,
} from '@phosphor-icons/react'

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

export function ClientReviewSummary({ review, className = '' }) {
  if (!review || !review.response) return null

  const { response, analysis } = review
  const questions = Array.isArray(analysis?.client_questions) ? analysis.client_questions : []
  const answers = Array.isArray(response.answers) ? response.answers : []
  const answered = answers
    .filter((item) => questions[item.index] && String(item.answer || '').trim())
    .map((item) => ({
      index: item.index,
      question: questions[item.index].question,
      answer: String(item.answer).trim(),
    }))
  const approved = review.status === 'approved'

  return (
    <div className={`space-y-4 ${className}`}>
      <div
        className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 ${
          approved
            ? 'border-confirmed/25 bg-confirmed-bg/70'
            : 'border-unclear/25 bg-unclear-bg/70'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              approved ? 'bg-confirmed/12 text-confirmed' : 'bg-unclear/15 text-unclear'
            }`}
          >
            {approved ? (
              <CheckCircle size={20} weight="fill" />
            ) : (
              <WarningCircle size={20} weight="fill" />
            )}
          </span>
          <div>
            <p className="text-sm font-bold text-strong">
              {approved ? 'Scope approved' : 'Changes requested'}
            </p>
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
          {response.scopeConfirmed ? (
            <CheckCircle size={13} weight="fill" />
          ) : (
            <Clock size={13} weight="bold" />
          )}
          {response.scopeConfirmed ? 'Scope confirmed' : 'Scope not confirmed'}
        </span>
      </div>

      <div className="rounded-2xl border border-line bg-paper/70 p-4">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
          <ChatCircleDots size={16} className="text-teal" />
          Question answers · {answered.length}
        </p>
        {answered.length > 0 ? (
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
        ) : (
          <p className="mt-2 text-sm text-muted">No question answers were added.</p>
        )}
      </div>

      {(response.scopeChanges || response.message) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {response.scopeChanges && (
            <div className="min-w-0 rounded-2xl border border-line bg-paper/70 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
                <FileText size={15} className="text-unclear" />
                Scope changes
              </p>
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
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-muted">
                <ChatCircleDots size={15} className="text-teal" />
                Note to the project owner
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-ink [overflow-wrap:anywhere]">
                {response.message}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
