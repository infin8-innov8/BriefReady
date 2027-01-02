import { useEffect, useRef, useState } from 'react'
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  ChatCircleDots,
  Check,
  CheckCircle,
  ClockCounterClockwise,
  FileText,
  FloppyDisk,
  ListChecks,
  LockKey,
  Quotes,
  Sparkle,
  Target,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react'
import {
  deleteChatPermanently,
  listChats,
  listSavedRequests,
  listTrashedChats,
  restoreChat,
  saveRequestToAccount,
  trashChat,
} from '../api'
import { useCaptchaConfig } from '../captcha'
import { MAX_REQUEST_CHARS } from '../constants'
import { samples } from '../data/samples'
import { UnderlineScribble } from './Doodles'
import CaptchaWidget from './CaptchaWidget'
import HoldToDeleteButton from './HoldToDeleteButton'

const MAX_CHARS = MAX_REQUEST_CHARS

function getInitials(user) {
  const parts = user?.name?.trim().split(/\s+/).filter(Boolean) ?? []
  if (!parts.length) return (user?.email?.[0] ?? 'U').toUpperCase()
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export default function StartPage({
  user,
  initialText = '',
  activeChat = null,
  chatsVersion = 0,
  onOpenAuth,
  onGoHome,
  onReviewRequest,
  onOpenChat,
  onChatTrashed,
}) {
  const [text, setText] = useState(initialText || '')
  const [error, setError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedRequests, setSavedRequests] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [chats, setChats] = useState([])
  const [chatsLoading, setChatsLoading] = useState(false)
  const [chatsError, setChatsError] = useState('')
  const [trashOpen, setTrashOpen] = useState(false)
  const [trashedChats, setTrashedChats] = useState([])
  const [trashLoading, setTrashLoading] = useState(false)
  const [trashError, setTrashError] = useState('')
  const [chatActionError, setChatActionError] = useState('')
  const [busyChatId, setBusyChatId] = useState('')
  const [trashRefresh, setTrashRefresh] = useState(0)
  const [captchaToken, setCaptchaToken] = useState('')
  const { config: captchaConfig } = useCaptchaConfig()
  const textareaRef = useRef(null)
  const captchaRequired = !user && captchaConfig?.enabled === true

  useEffect(() => {
    setSaved(false)
    setSaveError('')
  }, [text])

  useEffect(() => {
    setSaved(false)
    setCaptchaToken('')
  }, [user?.email])

  useEffect(() => {
    let active = true
    if (!user?.email) {
      setSavedRequests([])
      setHistoryError('')
      setHistoryLoading(false)
      return undefined
    }

    setHistoryLoading(true)
    setHistoryError('')
    listSavedRequests()
      .then((items) => {
        if (active) setSavedRequests(items)
      })
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) {
          setSavedRequests([])
          return
        }
        setHistoryError(error?.message || 'Could not load saved requests.')
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })
    return () => {
      active = false
    }
  }, [user?.email])

  useEffect(() => {
    let active = true
    if (!user?.email) {
      setChats([])
      setChatsError('')
      setChatsLoading(false)
      return undefined
    }

    setChatsLoading(true)
    setChatsError('')
    listChats()
      .then((items) => {
        if (active) setChats(items)
      })
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) {
          setChats([])
          return
        }
        setChatsError(error?.message || 'Could not load your chats.')
      })
      .finally(() => {
        if (active) setChatsLoading(false)
      })
    return () => {
      active = false
    }
  }, [user?.email, chatsVersion])

  useEffect(() => {
    let active = true
    if (!user?.email) {
      setTrashedChats([])
      setTrashError('')
      setTrashLoading(false)
      return undefined
    }

    setTrashLoading(true)
    setTrashError('')
    listTrashedChats()
      .then((items) => {
        if (active) setTrashedChats(items)
      })
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) {
          setTrashedChats([])
          return
        }
        setTrashError(error?.message || 'Could not load your trash.')
      })
      .finally(() => {
        if (active) setTrashLoading(false)
      })
    return () => {
      active = false
    }
  }, [user?.email, chatsVersion, trashRefresh])

  async function handleMoveToTrash(chat) {
    if (!chat?.sessionId || busyChatId) return
    setBusyChatId(chat.sessionId)
    setChatActionError('')
    try {
      await trashChat(chat.sessionId)
      setChats((current) => current.filter((item) => item.sessionId !== chat.sessionId))
      setTrashRefresh((value) => value + 1)
      onChatTrashed?.(chat.sessionId)
    } catch (error) {
      if (error?.status === 401) {
        setChatActionError('Your session has expired. Sign in again to manage chats.')
      } else {
        setChatActionError(error?.message || 'Could not move this chat to the trash.')
      }
    } finally {
      setBusyChatId('')
    }
  }

  async function handleRestoreChat(chat) {
    if (!chat?.sessionId || busyChatId) return
    setBusyChatId(chat.sessionId)
    setChatActionError('')
    try {
      const restored = await restoreChat(chat.sessionId)
      setTrashedChats((current) => current.filter((item) => item.sessionId !== chat.sessionId))
      setChats((current) => [
        restored,
        ...current.filter((item) => item.sessionId !== chat.sessionId),
      ])
    } catch (error) {
      if (error?.status === 401) {
        setChatActionError('Your session has expired. Sign in again to manage chats.')
      } else {
        setChatActionError(error?.message || 'Could not restore this chat.')
      }
    } finally {
      setBusyChatId('')
    }
  }

  async function handleDeletePermanently(chat) {
    if (!chat?.sessionId || busyChatId) return
    setBusyChatId(chat.sessionId)
    setChatActionError('')
    try {
      await deleteChatPermanently(chat.sessionId)
      setTrashedChats((current) => current.filter((item) => item.sessionId !== chat.sessionId))
    } catch (error) {
      if (error?.status === 401) {
        setChatActionError('Your session has expired. Sign in again to manage chats.')
      } else {
        setChatActionError(error?.message || 'Could not permanently delete this chat.')
      }
    } finally {
      setBusyChatId('')
    }
  }

  function loadSavedRequest(item) {
    setText(item.text)
    setError('')
    setSaveError('')
    setSaved(false)
    textareaRef.current?.focus()
  }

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
    if (!user && !captchaConfig) {
      setError('Security check is still loading. Please wait a moment and try again.')
      return
    }
    if (captchaRequired && !captchaToken) {
      setError('Complete the security check before reviewing the request.')
      return
    }
    setError('')
    onReviewRequest(text.trim(), captchaRequired ? captchaToken : '')
  }

  // Draft saving requires a real backend account and persists in PostgreSQL.
  async function handleSave() {
    if (!user) {
      onOpenAuth('signup')
      return
    }
    if (!text.trim()) {
      setError('Paste the client’s message before saving.')
      textareaRef.current?.focus()
      return
    }
    if (saving) return

    setSaving(true)
    setSaveError('')
    try {
      const item = await saveRequestToAccount(text.trim())
      setSavedRequests((current) => [item, ...current].slice(0, 50))
      setSaved(true)
      setError('')
    } catch (saveRequestError) {
      if (saveRequestError?.status === 401) {
        setSaveError('Your session has expired. Sign in again to save this request.')
      } else {
        setSaveError(saveRequestError?.message || 'Could not save the request. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="relative overflow-hidden pb-20 pt-28 sm:pt-32 lg:pb-28 lg:pt-36">
      <div className="pointer-events-none absolute inset-0">
        <div className="paper-grid absolute inset-x-0 top-0 h-[420px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute -right-32 top-24 h-[440px] w-[440px] rounded-full bg-glow-teal blur-3xl opacity-60" />
        <div className="absolute -left-24 top-64 h-[320px] w-[320px] rounded-full bg-glow-amber blur-3xl opacity-50" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 text-sm font-bold text-muted transition hover:text-strong"
        >
          <ArrowLeft size={16} weight="bold" />
          Back to home
        </button>

        <div className="mt-7 grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-surface/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-teal shadow-sm backdrop-blur">
              <Sparkle size={13} weight="fill" />
              Step 1 of 3 · New request
            </div>

            <h1 className="mt-5 max-w-[680px] font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-strong sm:text-[54px] lg:text-[60px] text-balance">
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
              className="mt-8 rounded-[28px] border border-line bg-surface p-5 soft-shadow sm:p-7"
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
                className="mt-3 min-h-[250px] w-full resize-y rounded-2xl border border-line bg-paper/70 p-4 text-[15px] leading-7 text-ink outline-none transition placeholder:text-muted/55 focus:border-teal focus:bg-surface focus:ring-2 focus:ring-teal/15 sm:p-5 sm:text-base"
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
                      className="rounded-full border border-line bg-paper px-3.5 py-2 text-xs font-bold text-strong transition hover:border-teal/40 hover:bg-soft hover:text-teal"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              {!user && captchaConfig?.enabled !== false && (
                <div className="mt-5">
                  <CaptchaWidget
                    action="start_review"
                    onTokenChange={(token) => {
                      setCaptchaToken(token)
                      if (error && token) setError('')
                    }}
                  />
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-navy/15 transition duration-300 hover:-translate-y-0.5 hover:bg-primary-hover"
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
                  disabled={saved || saving}
                  className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition ${
                    saved
                      ? 'cursor-default border-confirmed/25 bg-confirmed-bg text-confirmed'
                      : 'border-line bg-surface text-strong hover:border-teal/50 hover:bg-soft'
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
                      ? 'Saved to your account'
                      : saving
                        ? 'Saving…'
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
            <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                What happens next
              </p>
              <div className="mt-5 space-y-5">
                {[
                  {
                    icon: Quotes,
                    tone: 'bg-blue-tint text-blue',
                    title: 'Exact words stay visible',
                    text: 'Your pasted message stays beside the review, so every finding is easy to check against the source.',
                  },
                  {
                    icon: ListChecks,
                    tone: 'bg-confirmed-tint text-confirmed',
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
                        <p className="text-sm font-bold text-strong">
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
              <div className="rounded-[28px] border border-teal/20 bg-teal-tint p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-solid text-sm font-bold text-white">
                    {getInitials(user)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-strong">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>
                </div>
                <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-muted">
                  <CheckCircle size={17} weight="fill" className="mt-1 shrink-0 text-confirmed" />
                  You’re signed in. Saved drafts and request history sync to your account.
                </p>
              </div>
            ) : (
              <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-soft text-teal">
                  <FileText size={22} weight="duotone" />
                </span>
                <h2 className="mt-4 font-display text-[26px] font-semibold leading-tight text-strong">
                  You can keep going as a guest.
                </h2>
                <p className="mt-3 text-sm leading-6 text-muted">
                  Paste, review, and ask questions without signing up. An account is only needed for
                  saved drafts and request history.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
                >
                  Sign in or create account
                  <ArrowRight size={16} weight="bold" />
                </button>
              </div>
            )}

            {user && (
              <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    <ClockCounterClockwise size={17} className="text-teal" />
                    Your chats
                  </p>
                  <div className="flex items-center gap-2">
                    {!chatsLoading && chats.length > 0 && (
                      <span className="rounded-full bg-soft px-2.5 py-1 text-[11px] font-bold text-muted">
                        {chats.length}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setTrashOpen((open) => !open)}
                      aria-expanded={trashOpen}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                        trashOpen
                          ? 'border-teal/40 bg-teal-tint text-teal'
                          : 'border-line bg-surface text-muted hover:border-teal/40 hover:text-teal'
                      }`}
                    >
                      <Trash size={12} weight="bold" />
                      Trash{trashedChats.length > 0 ? ` ${trashedChats.length}` : ''}
                    </button>
                  </div>
                </div>

                {chatActionError && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
                    <WarningCircle size={16} className="mt-0.5 shrink-0" />
                    {chatActionError}
                  </p>
                )}

                {chatsLoading && (
                  <p className="mt-4 text-sm text-muted">Loading your chats…</p>
                )}
                {chatsError && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
                    <WarningCircle size={16} className="mt-0.5 shrink-0" />
                    {chatsError}
                  </p>
                )}
                {!chatsLoading && !chatsError && chats.length === 0 && (
                  <p className="mt-4 text-sm leading-6 text-muted">
                    No chats yet. Paste a client request to start your first one.
                  </p>
                )}
                {!chatsLoading && chats.length > 0 && (
                  <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
                    {chats.slice(0, 20).map((chat) => (
                      <div
                        key={chat.sessionId}
                        className="flex items-center gap-1 rounded-xl border border-line bg-paper/70 pr-1.5 transition hover:border-teal/40 hover:bg-soft"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenChat(chat)}
                          aria-label={`Open chat ${chat.name}`}
                          className="min-w-0 flex-1 px-3 py-3 text-left"
                        >
                          <span className="line-clamp-2 block text-sm font-bold leading-5 text-strong">
                            {chat.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveToTrash(chat)}
                          disabled={Boolean(busyChatId)}
                          aria-label={`Move ${chat.name} to trash`}
                          title="Move to trash"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-missing-bg hover:text-missing disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {trashOpen && (
                  <div className="mt-4 rounded-2xl border border-line bg-paper/70 p-3.5">
                    <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.13em] text-muted">
                      <Trash size={14} className="text-missing" />
                      Trash
                    </p>
                    {trashLoading && (
                      <p className="mt-3 text-xs font-semibold text-muted">Loading trash…</p>
                    )}
                    {trashError && (
                      <p className="mt-3 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3 py-2 text-xs font-semibold leading-5 text-missing">
                        <WarningCircle size={15} className="mt-0.5 shrink-0" />
                        {trashError}
                      </p>
                    )}
                    {!trashLoading && !trashError && trashedChats.length === 0 && (
                      <p className="mt-3 text-xs leading-5 text-muted">
                        Trash is empty. Chats moved here can be restored or deleted forever.
                      </p>
                    )}
                    {!trashLoading && trashedChats.length > 0 && (
                      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                        {trashedChats.map((chat) => (
                          <div
                            key={chat.sessionId}
                            className="rounded-xl border border-line bg-surface p-3"
                          >
                            <p className="line-clamp-2 text-sm font-bold leading-5 text-strong">
                              {chat.name}
                            </p>
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleRestoreChat(chat)}
                                disabled={Boolean(busyChatId)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-strong transition hover:border-teal/50 hover:text-teal disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <ArrowCounterClockwise size={13} weight="bold" />
                                Restore
                              </button>
                              <HoldToDeleteButton
                                onConfirm={() => handleDeletePermanently(chat)}
                                disabled={Boolean(busyChatId)}
                                label="Hold to delete"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="mt-3 text-[11px] leading-5 text-muted">
                      Press and hold the delete button until the bar fills. Releasing early keeps
                      the chat safe.
                    </p>
                  </div>
                )}
              </div>
            )}

            {!user && activeChat && (
              <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
                  <ChatCircleDots size={17} className="text-teal" />
                  Current temporary chat
                </p>
                <button
                  type="button"
                  onClick={() => onOpenChat(activeChat)}
                  aria-label={`Open chat ${activeChat.name}`}
                  className="mt-4 block w-full rounded-xl border border-line bg-paper/70 p-3 text-left transition hover:border-teal/40 hover:bg-soft"
                >
                  <span className="line-clamp-2 block text-sm font-bold leading-5 text-strong">
                    {activeChat.name}
                  </span>
                </button>
              </div>
            )}

            {user && (
              <div className="rounded-[28px] border border-line bg-surface p-6 soft-shadow">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    <ClockCounterClockwise size={17} className="text-teal" />
                    Saved client requests
                  </p>
                  {!historyLoading && savedRequests.length > 0 && (
                    <span className="rounded-full bg-soft px-2.5 py-1 text-[11px] font-bold text-muted">
                      {savedRequests.length}
                    </span>
                  )}
                </div>

                {historyLoading && (
                  <p className="mt-4 text-sm text-muted">Loading saved requests…</p>
                )}
                {historyError && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-2.5 text-xs font-semibold leading-5 text-missing">
                    <WarningCircle size={16} className="mt-0.5 shrink-0" />
                    {historyError}
                  </p>
                )}
                {!historyLoading && !historyError && savedRequests.length === 0 && (
                  <p className="mt-4 text-sm leading-6 text-muted">
                    Nothing saved yet. Use “Save &amp; revisit” to keep a client request here.
                  </p>
                )}
                {!historyLoading && savedRequests.length > 0 && (
                  <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
                    {savedRequests.slice(0, 12).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => loadSavedRequest(item)}
                        className="block w-full rounded-xl border border-line bg-paper/70 p-3 text-left transition hover:border-teal/40 hover:bg-soft"
                      >
                        <span className="line-clamp-2 text-sm leading-5 text-ink">{item.text}</span>
                        <span className="mt-1.5 block text-[11px] font-semibold text-muted">
                          {new Date(item.savedAt).toLocaleString()}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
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
