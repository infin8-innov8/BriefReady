import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChatCircleDots,
  Check,
  CheckCircle,
  FileText,
  FloppyDisk,
  ListChecks,
  LockKey,
  Quotes,
  Sparkle,
  Target,
  WarningCircle,
} from '@phosphor-icons/react'
import { samples } from '../data/samples'
import { UnderlineScribble } from './Doodles'

// Mirrors LLM_MAX_INPUT_CHARS in Django settings and validates before submit.
const MAX_CHARS = 5000
const SAVED_REQUESTS_KEY = 'briefready_saved_requests'

function getInitials(user) {
  const parts = user?.name?.trim().split(/\s+/).filter(Boolean) ?? []
  if (!parts.length) return (user?.email?.[0] ?? 'U').toUpperCase()
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export default function StartPage({ user, initialText = '', onOpenAuth, onGoHome, onReviewRequest }) {
  const [text, setText] = useState(initialText || '')
  const [error, setError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState(false)
  const textareaRef = useRef(null)

  useEffect(() => {
    setSaved(false)
    setSaveError('')
  }, [text])

  useEffect(() => {
    setSaved(false)
  }, [user?.email])

  function useSample(sample) {
    setText(sample.original)
    setError('')
    textareaRef.current?.focus()
  }

  // Submitting hands the trimmed request to App, which stores it and navigates
  // to /review where the slow model call is made and displayed.
  function handleSubmit(event) {
    event.preventDefault()
    if (!text.trim()) {
      setError('Paste the client’s message before continuing.')
      textareaRef.current?.focus()
      return
    }
    setError('')
    onReviewRequest(text.trim())
  }

  // Draft saving is gated behind local authentication by design.
  function handleSave() {
    if (!user) {
      onOpenAuth('signup')
      return
    }
    if (!text.trim()) {
      setError('Paste the client’s message before saving.')
      textareaRef.current?.focus()
      return
    }

    try {
      const key = `${SAVED_REQUESTS_KEY}:${user.email}`
      let existing = []
      try {
        const parsed = JSON.parse(window.localStorage.getItem(key) || '[]')
        existing = Array.isArray(parsed) ? parsed : []
      } catch {
        existing = []
      }

      const next = [
        { id: Date.now(), text: text.trim(), savedAt: new Date().toISOString() },
        ...existing,
      ].slice(0, 20)
      window.localStorage.setItem(key, JSON.stringify(next))
      setSaved(true)
      setSaveError('')
      setError('')
    } catch {
      setSaveError('This browser could not save the draft. Check your storage settings and try again.')
    }
  }

  return (
    <section className="relative overflow-hidden pb-20 pt-28 sm:pt-32 lg:pb-28 lg:pt-36">
      <div className="pointer-events-none absolute inset-0">
        <div className="paper-grid absolute inset-x-0 top-0 h-[420px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute -right-32 top-24 h-[440px] w-[440px] rounded-full bg-[#d8eef2] blur-3xl opacity-60" />
        <div className="absolute -left-24 top-64 h-[320px] w-[320px] rounded-full bg-[#fff0cf] blur-3xl opacity-50" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 text-sm font-bold text-muted transition hover:text-navy"
        >
          <ArrowLeft size={16} weight="bold" />
          Back to home
        </button>

        <div className="mt-7 grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-white/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal shadow-sm backdrop-blur">
              <Sparkle size={13} weight="fill" />
              Step 1 of 3 · New request
            </div>

            <h1 className="mt-5 max-w-[680px] font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-navy sm:text-[54px] lg:text-[60px] text-balance">
              Paste the client’s{' '}
              <span className="relative inline-block text-teal">
                exact request.
                <UnderlineScribble className="absolute -bottom-2 left-0 h-3 w-full text-[#e3b45a]" />
              </span>
            </h1>

            <p className="mt-6 max-w-[610px] text-base leading-7 text-muted sm:text-[17px] sm:leading-8">
              Use the wording from WhatsApp, Slack, or email exactly as you received it. BriefReady
              keeps the original message beside the review so every point can be traced back to the
              client’s own words.
            </p>

            <form
              onSubmit={handleSubmit}
              className="mt-8 rounded-[28px] border border-line bg-white p-5 soft-shadow sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="client-request"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-muted"
                >
                  Client request wording
                </label>
                <span className="text-xs font-semibold text-muted/80">
                  {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
                </span>
              </div>

              <textarea
                ref={textareaRef}
                id="client-request"
                value={text}
                maxLength={MAX_CHARS}
                onChange={(event) => {
                  setText(event.target.value)
                  if (error) setError('')
                }}
                placeholder="Paste the client’s message here — for example: “Hi, can you build a modern website for my bakery quickly?”"
                className="mt-3 min-h-[250px] w-full resize-y rounded-2xl border border-line bg-paper/70 p-4 text-[15px] leading-7 text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15 sm:p-5 sm:text-base"
              />

              {error && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
                  <WarningCircle size={16} className="mt-0.5 shrink-0" />
                  {error}
                </p>
              )}

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Try a sample message
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {samples.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => useSample(sample)}
                      className="rounded-full border border-line bg-paper px-3.5 py-2 text-xs font-bold text-navy transition hover:border-teal/40 hover:bg-soft hover:text-teal"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-navy px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-navy/15 transition duration-300 hover:-translate-y-0.5 hover:bg-blue"
                >
                  Review request
                  <ArrowRight
                    size={17}
                    weight="bold"
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saved}
                  className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition ${
                    saved
                      ? 'cursor-default border-confirmed/25 bg-confirmed-bg text-confirmed'
                      : 'border-line bg-white text-navy hover:border-teal/50 hover:bg-soft'
                  }`}
                >
                  {user ? (
                    saved ? (
                      <Check size={17} weight="bold" />
                    ) : (
                      <FloppyDisk size={17} />
                    )
                  ) : (
                    <LockKey size={17} />
                  )}
                  {user
                    ? saved
                      ? 'Saved on this device'
                      : 'Save & revisit'
                    : 'Sign in to save & revisit'}
                </button>
              </div>

              {saveError && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
                  <WarningCircle size={16} className="mt-0.5 shrink-0" />
                  {saveError}
                </p>
              )}

              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
                <LockKey size={15} className="mt-0.5 shrink-0 text-teal" />
                Core review works without an account. Saving drafts and request history are
                unlocked when you sign up or sign in.
              </p>
            </form>
          </div>

          <aside className="space-y-5">
            <div className="rounded-[28px] border border-line bg-white p-6 soft-shadow">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                What happens next
              </p>
              <div className="mt-5 space-y-5">
                {[
                  {
                    icon: Quotes,
                    tone: 'bg-[#eaf1fb] text-blue',
                    title: 'Exact words stay visible',
                    text: 'Your pasted message stays beside the review, so every finding is easy to check against the source.',
                  },
                  {
                    icon: ListChecks,
                    tone: 'bg-[#eef7f3] text-confirmed',
                    title: 'Confirmed, Unclear, Missing',
                    text: 'Each point gets a clear status with a quote or a plain-English reason for why it needs attention.',
                  },
                  {
                    icon: Target,
                    tone: 'bg-unclear-bg text-unclear',
                    title: 'Questions before you quote',
                    text: 'Get short, polite questions ranked by impact so you can resolve blockers before pricing.',
                  },
                ].map((item, index) => {
                  const Icon = item.icon
                  return (
                    <div key={item.title} className="flex gap-3.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                      >
                        <Icon size={20} weight="duotone" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-navy">
                          <span className="mr-1.5 text-xs font-bold text-muted/70">
                            {index + 1}.
                          </span>
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-muted">{item.text}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {user ? (
              <div className="rounded-[28px] border border-teal/20 bg-[#eef8f8] p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-bold text-white">
                    {getInitials(user)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>
                </div>
                <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-muted">
                  <CheckCircle size={17} weight="fill" className="mt-1 shrink-0 text-confirmed" />
                  You’re signed in. Saving and request history are unlocked on this browser.
                </p>
              </div>
            ) : (
              <div className="rounded-[28px] border border-line bg-white p-6 soft-shadow">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-soft text-teal">
                  <FileText size={22} weight="duotone" />
                </span>
                <h2 className="mt-4 font-display text-[26px] font-semibold leading-tight text-navy">
                  You can keep going as a guest.
                </h2>
                <p className="mt-3 text-sm leading-6 text-muted">
                  Paste, review, and ask questions without signing up. An account is only needed for
                  saved drafts and request history.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-blue"
                >
                  Sign in or create account
                  <ArrowRight size={16} weight="bold" />
                </button>
              </div>
            )}

            <div className="rounded-[24px] border border-line bg-paper/80 p-5">
              <p className="flex items-start gap-2 text-xs leading-5 text-muted">
                <ChatCircleDots size={17} className="mt-0.5 shrink-0 text-teal" />
                No account wall. Start with the client’s own words and decide later whether you want
                to save the draft.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
