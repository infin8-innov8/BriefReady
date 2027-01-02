import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  CalendarDots,
  CaretDown,
  ChatCircleDots,
  Check,
  CheckCircle,
  ClipboardText,
  Coffee,
  Copy,
  Eye,
  FileText,
  GraduationCap,
  Heart,
  Lightning,
  List,
  ListChecks,
  LockKey,
  PencilSimple,
  Quotes,
  ShieldCheck,
  Sparkle,
  Target,
  User,
  UsersThree,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import {
  CoffeeDoodle,
  HeroScene,
  LogoMark,
  SmallArrowDoodle,
  UnderlineScribble,
} from './components/Doodles'
import InteractiveDemo from './components/InteractiveDemo'
import AuthDialog from './components/AuthDialog'
import ChangePasswordDialog from './components/ChangePasswordDialog'
import ClientReviewPage from './components/ClientReviewPage'
import { PrivacyPage, TermsPage } from './components/LegalPage'
import ReviewPage from './components/ReviewPage'
import StartPage from './components/StartPage'
import ThemeToggle from './components/ThemeToggle'
import UserMenu from './components/UserMenu'
import CalendarGate from './calendar/CalendarGate'
import InvitePage from './calendar/InvitePage'

const CalendarWorkspace = lazy(() => import('./calendar/CalendarWorkspace'))
import { clearUser, loadUser, refreshCurrentUser, signOutAccount } from './auth'
import {
  createReviewSessionId,
  getChatFromAccount,
  loadReviewSession,
  saveChatToAccount,
  saveReviewSession,
} from './api'

const COFFEE_URL = 'https://buymeacoffee.com/pranav_vasankar'
const REVIEW_SESSION_KEY = 'briefready_review_session_id'
const LEGACY_REVIEW_MESSAGES_KEY = 'briefready_review_messages'
const LEGACY_REQUEST_TEXT_KEY = 'briefready_request_text'

// Map clean URL paths to the client-side views.
function getRoute(pathname = window.location.pathname) {
  const path = pathname.replace(/\/+$/, '')
  if (path === '/start') return 'start'
  if (path === '/review') return 'review'
  if (path === '/calendar') return 'calendar'
  if (path === '/privacy') return 'privacy'
  if (path === '/terms') return 'terms'
  const clientReviewMatch = path.match(/^\/review\/([^/]+)$/)
  if (clientReviewMatch) {
    try {
      return { name: 'clientReview', token: decodeURIComponent(clientReviewMatch[1]) }
    } catch {
      return 'home'
    }
  }
  const calendarInviteMatch = path.match(/^\/calendar\/invite\/([^/]+)$/)
  if (calendarInviteMatch) {
    try {
      return { name: 'calendarInvite', token: decodeURIComponent(calendarInviteMatch[1]) }
    } catch {
      return 'home'
    }
  }
  return 'home'
}

// Each client wording becomes a timestamped message so the review page can show
// when a clarification arrived and let the user edit any message later.
function createMessage(text) {
  return {
    id:
      globalThis.crypto?.randomUUID?.() ??
      `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  }
}

function sanitizeStoredMessages(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter((message) => message && typeof message.text === 'string' && message.text.trim())
    .map((message) => ({
      id:
        typeof message.id === 'string' && message.id
          ? message.id
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      text: message.text.trim(),
      createdAt:
        typeof message.createdAt === 'string' &&
        !Number.isNaN(Date.parse(message.createdAt))
          ? message.createdAt
          : new Date().toISOString(),
    }))
}

const MAX_CHAT_NAME_LENGTH = 80

function cleanChatName(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_NAME_LENGTH)
}

function defaultChatNameFromMessages(value) {
  const firstMessage = Array.isArray(value)
    ? value.find((message) => typeof message?.text === 'string' && message.text.trim())
    : null
  const firstText = typeof firstMessage?.text === 'string' ? firstMessage.text : ''
  const collapsed = firstText.split(/\s+/).join(' ')
  if (collapsed.length <= MAX_CHAT_NAME_LENGTH) return collapsed
  return `${collapsed.slice(0, MAX_CHAT_NAME_LENGTH - 1).trimEnd()}…`
}

function buildAnalysisRecord(analysis, analysisText) {
  if (!analysis || typeof analysis !== 'object' || Array.isArray(analysis)) return null
  if (Object.keys(analysis).length === 0) return null
  return {
    text: typeof analysisText === 'string' ? analysisText : '',
    analysis,
  }
}

// Only the opaque session id lives in sessionStorage. Temporary client wording
// is hydrated from and persisted to Redis with a server-side TTL.
function readReviewSessionId() {
  try {
    return window.sessionStorage.getItem(REVIEW_SESSION_KEY) || ''
  } catch {
    return ''
  }
}

function storeReviewSessionId(sessionId) {
  try {
    if (sessionId) window.sessionStorage.setItem(REVIEW_SESSION_KEY, sessionId)
    else window.sessionStorage.removeItem(REVIEW_SESSION_KEY)
  } catch {
    // Session storage can be unavailable in private or restricted browser modes.
  }
}

function removeReviewSessionId() {
  storeReviewSessionId('')
}

const navLinks = [
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Features', href: '#features' },
  { label: 'Example', href: '#example' },
  { label: 'About', href: '#about' },
]

function Reveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

function SectionLabel({ children, tone = 'teal' }) {
  const tones = {
    teal: 'bg-teal/10 text-teal ring-teal/15',
    blue: 'bg-blue/10 text-blue ring-blue/15',
    amber: 'bg-unclear/10 text-unclear ring-unclear/15',
    light: 'bg-white/10 text-[#bfe3e9] ring-white/15',
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] ring-1 ${tones[tone]}`}
    >
      <Sparkle size={13} weight="fill" />
      {children}
    </span>
  )
}

function App() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [route, setRoute] = useState(() => getRoute())
  const [messages, setMessages] = useState([])
  const [chatName, setChatName] = useState('')
  const [projectNameIsAuto, setProjectNameIsAuto] = useState(true)
  const [analysisRecord, setAnalysisRecord] = useState(null)
  const [sessionId, setSessionId] = useState(() => readReviewSessionId())
  const [sessionReady, setSessionReady] = useState(false)
  const [reviewCaptchaToken, setReviewCaptchaToken] = useState('')
  const [sessionError, setSessionError] = useState('')
  const [autosaveStatus, setAutosaveStatus] = useState('idle')
  const [autosaveError, setAutosaveError] = useState('')
  const [chatsVersion, setChatsVersion] = useState(0)
  const [user, setUser] = useState(() => loadUser())
  const [authMode, setAuthMode] = useState(null)
  const [authPrefillEmail, setAuthPrefillEmail] = useState('')
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [signOutNotice, setSignOutNotice] = useState('')
  const calendarAuthPromptedRef = useRef(false)
  const syncQueueRef = useRef(Promise.resolve())
  const hasLocalActivityRef = useRef(false)
  const saveVersionRef = useRef(0)
  const latestSnapshotRef = useRef({ name: '', messages: [], analysis: null, analysisText: '' })

  const snapshot = useMemo(
    () => ({
      name: cleanChatName(chatName),
      messages,
      analysis: analysisRecord?.analysis ?? null,
      analysisText: analysisRecord?.text ?? '',
    }),
    [chatName, messages, analysisRecord],
  )

  useEffect(() => {
    latestSnapshotRef.current = snapshot
  }, [snapshot])

  const enqueueChatSave = useCallback((targetSessionId, snapshotToSave, accountUser) => {
    if (!targetSessionId || !snapshotToSave?.messages?.length) return
    const version = ++saveVersionRef.current
    setAutosaveStatus('saving')
    setAutosaveError('')
    syncQueueRef.current = syncQueueRef.current
      .catch(() => {})
      .then(async () => {
        let temporaryError = null
        let accountError = null
        try {
          await saveReviewSession(targetSessionId, snapshotToSave)
        } catch (error) {
          temporaryError = error
        }
        if (accountUser) {
          try {
            await saveChatToAccount(targetSessionId, snapshotToSave)
          } catch (error) {
            accountError = error
          }
        }

        if (version === saveVersionRef.current) {
          setSessionError(
            temporaryError
              ? temporaryError?.message ||
                  'Temporary storage is unavailable. Your messages may not persist.'
              : '',
          )
          setAutosaveError(
            accountError
              ? accountError?.status === 401
                ? 'Your session has expired. Sign in again to sync this chat to your account.'
                : accountError?.message || 'Could not autosave this chat. Please try again.'
              : '',
          )
          setAutosaveStatus(temporaryError || accountError ? 'error' : 'saved')
        }
        if (accountUser && !accountError) setChatsVersion((value) => value + 1)
      })
  }, [])

  const handleAnalysisChange = useCallback((record) => {
    if (!record?.analysis || typeof record.analysis !== 'object') return
    hasLocalActivityRef.current = true
    setAnalysisRecord({
      text: typeof record.text === 'string' ? record.text : '',
      analysis: record.analysis,
    })
  }, [])

  const handleAuthenticated = useCallback((account) => {
    setUser(account)
    setAuthMode(null)
    setAuthPrefillEmail('')
    setSignOutNotice('')
  }, [])

  useEffect(() => {
    if (!signOutNotice) return undefined
    const timer = window.setTimeout(() => setSignOutNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [signOutNotice])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    function onPopState() {
      setRoute(getRoute())
      setMenuOpen(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    let active = true
    refreshCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        // Keep the cached profile if the backend is temporarily unreachable.
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    async function hydrateReviewSession() {
      let hydratedSessionId = readReviewSessionId()
      let initialMessages = []
      let initialName = ''
      let initialAnalysis = null
      let legacyMessages = []
      let legacyRequestText = ''

      try {
        const legacy = window.sessionStorage.getItem(LEGACY_REVIEW_MESSAGES_KEY)
        if (legacy) legacyMessages = sanitizeStoredMessages(JSON.parse(legacy))
        legacyRequestText = window.sessionStorage.getItem(LEGACY_REQUEST_TEXT_KEY)?.trim() || ''
      } catch {
        legacyMessages = []
        legacyRequestText = ''
      }

      try {
        if (legacyMessages.length || legacyRequestText) {
          initialMessages = legacyMessages.length
            ? legacyMessages
            : [createMessage(legacyRequestText)]
          initialName = defaultChatNameFromMessages(initialMessages)
          hydratedSessionId = hydratedSessionId || createReviewSessionId()
          await saveReviewSession(hydratedSessionId, {
            name: initialName,
            messages: initialMessages,
            analysis: null,
            analysisText: '',
          })
          storeReviewSessionId(hydratedSessionId)
          window.sessionStorage.removeItem(LEGACY_REVIEW_MESSAGES_KEY)
          window.sessionStorage.removeItem(LEGACY_REQUEST_TEXT_KEY)
        } else if (hydratedSessionId) {
          const loaded = await loadReviewSession(hydratedSessionId)
          if (loaded === null) {
            let accountChat = null
            const cachedUser = loadUser()
            if (cachedUser?.email) {
              try {
                accountChat = await getChatFromAccount(hydratedSessionId)
              } catch {
                accountChat = null
              }
            }
            if (accountChat) {
              initialMessages = sanitizeStoredMessages(accountChat.messages)
              initialName =
                cleanChatName(accountChat.name) || defaultChatNameFromMessages(initialMessages)
              initialAnalysis = buildAnalysisRecord(
                accountChat.analysis,
                accountChat.analysisText,
              )
            } else {
              removeReviewSessionId()
              hydratedSessionId = ''
            }
          } else {
            initialMessages = sanitizeStoredMessages(loaded.messages)
            initialName =
              cleanChatName(loaded.name) || defaultChatNameFromMessages(initialMessages)
            initialAnalysis = buildAnalysisRecord(loaded.analysis, loaded.analysisText)
          }
        }
      } catch (error) {
        if (!active) return
        setSessionError(
          error?.message || 'Temporary storage is unavailable. Your messages may not persist.',
        )
        if (!hydratedSessionId && initialMessages.length) {
          hydratedSessionId = createReviewSessionId()
          storeReviewSessionId(hydratedSessionId)
        }
      }

      if (!active) return
      if (!hasLocalActivityRef.current) {
        const initialDefaultName = defaultChatNameFromMessages(initialMessages)
        const initialAiName = cleanChatName(initialAnalysis?.analysis?.project_name)
        setSessionId(hydratedSessionId)
        setMessages(initialMessages)
        setChatName(initialName)
        setProjectNameIsAuto(
          !cleanChatName(initialName) ||
            initialName === initialDefaultName ||
            (Boolean(initialAiName) && initialName === initialAiName),
        )
        setAnalysisRecord(initialAnalysis)
        setAutosaveStatus(initialMessages.length ? 'saved' : 'idle')
      }
      setSessionReady(true)
    }

    hydrateReviewSession()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!sessionReady || !sessionId || !snapshot.messages.length) return undefined
    const timer = window.setTimeout(() => {
      enqueueChatSave(sessionId, snapshot, user?.email ? user : null)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [sessionReady, sessionId, snapshot, user, enqueueChatSave])

  useEffect(() => {
    if (route !== 'home') window.scrollTo({ top: 0, behavior: 'auto' })
  }, [route])

  useEffect(() => {
    const aiName = cleanChatName(analysisRecord?.analysis?.project_name)
    if (!sessionReady || !projectNameIsAuto || !aiName) return
    setChatName((current) => (current === aiName ? current : aiName))
  }, [analysisRecord, projectNameIsAuto, sessionReady])

  function goTo(path, hash = '') {
    const url = hash ? `${path}#${hash}` : path
    const current = `${window.location.pathname}${window.location.hash}`
    if (current !== url) window.history.pushState({}, '', url)
    setRoute(getRoute(path))
    setMenuOpen(false)
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (hash) {
          document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' })
        }
      })
    })
  }

  function flushCurrentChat(accountUser = user) {
    if (!sessionId || !latestSnapshotRef.current.messages.length) return
    enqueueChatSave(sessionId, latestSnapshotRef.current, accountUser?.email ? accountUser : null)
  }

  // A submitted request starts a fresh, timestamped chat and automatically saves it.
  function handleReviewRequest(text, captchaToken = '') {
    flushCurrentChat()
    const nextSessionId = createReviewSessionId()
    const firstMessage = createMessage(text)
    hasLocalActivityRef.current = true
    setReviewCaptchaToken(user ? '' : captchaToken)
    setSessionId(nextSessionId)
    storeReviewSessionId(nextSessionId)
    setSessionError('')
    setAutosaveError('')
    setMessages([firstMessage])
    setChatName(defaultChatNameFromMessages([firstMessage]))
    setProjectNameIsAuto(true)
    setAnalysisRecord(null)
    setAutosaveStatus('saving')
    setSessionReady(true)
    goTo('/review')
  }

  function handleOpenChat(chat) {
    if (!chat?.sessionId || !Array.isArray(chat.messages)) return
    const nextMessages = sanitizeStoredMessages(chat.messages)
    if (!nextMessages.length) return
    if (chat.sessionId !== sessionId) flushCurrentChat()
    const nextAnalysis = buildAnalysisRecord(chat.analysis, chat.analysisText)
    const nextName = cleanChatName(chat.name) || defaultChatNameFromMessages(nextMessages)
    const nextAiName = cleanChatName(nextAnalysis?.analysis?.project_name)
    hasLocalActivityRef.current = true
    setReviewCaptchaToken('')
    setSessionId(chat.sessionId)
    storeReviewSessionId(chat.sessionId)
    setMessages(nextMessages)
    setChatName(nextName)
    setProjectNameIsAuto(
      !cleanChatName(chat.name) ||
        nextName === defaultChatNameFromMessages(nextMessages) ||
        (Boolean(nextAiName) && nextName === nextAiName),
    )
    setAnalysisRecord(nextAnalysis)
    setSessionError('')
    setAutosaveError('')
    setAutosaveStatus('saved')
    setSessionReady(true)
    goTo('/review')
  }

  function handleAddMessage(text) {
    hasLocalActivityRef.current = true
    setMessages((current) => [...current, createMessage(text)])
  }

  function handleUpdateMessage(id, text) {
    hasLocalActivityRef.current = true
    setMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, text: text.trim() } : message,
      ),
    )
  }

  function handleChatNameChange(value, isAuto = false) {
    hasLocalActivityRef.current = true
    const cleaned = typeof value === 'string' ? value.slice(0, MAX_CHAT_NAME_LENGTH) : ''
    setChatName(cleaned)
    setProjectNameIsAuto(Boolean(isAuto) || !cleaned.trim())
  }

  function handleChatTrashed(trashedSessionId) {
    if (!trashedSessionId || trashedSessionId !== sessionId) return
    hasLocalActivityRef.current = true
    saveVersionRef.current += 1
    removeReviewSessionId()
    setReviewCaptchaToken('')
    setSessionId('')
    setMessages([])
    setChatName('')
    setProjectNameIsAuto(true)
    setAnalysisRecord(null)
    setSessionError('')
    setAutosaveError('')
    setAutosaveStatus('idle')
  }

  function handleStartNew() {
    flushCurrentChat()
    hasLocalActivityRef.current = true
    setReviewCaptchaToken('')
    setSessionId('')
    removeReviewSessionId()
    setMessages([])
    setChatName('')
    setProjectNameIsAuto(true)
    setAnalysisRecord(null)
    setSessionError('')
    setAutosaveError('')
    setAutosaveStatus('idle')
    setSessionReady(true)
    goTo('/start')
  }

  function goToSection(hash) {
    if (route === 'home') {
      if (window.location.hash !== `#${hash}`) window.history.pushState({}, '', `/#${hash}`)
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setMenuOpen(false)
      return
    }
    goTo('/', hash)
  }

  function openAuth(mode, prefillEmail = '') {
    setMenuOpen(false)
    setAuthPrefillEmail(prefillEmail || '')
    setAuthMode(mode)
  }

  function closeAuth() {
    setAuthMode(null)
    setAuthPrefillEmail('')
  }

  function handleSignOut() {
    flushCurrentChat(user)
    signOutAccount()
    clearUser()
    setUser(null)
    setMenuOpen(false)
    setSignOutNotice('You’ve been signed out.')
    if (route === 'calendar') goTo('/')
  }

  function handleCalendarInviteResponded(action, invite) {
    setSignOutNotice(
      action === 'accept'
        ? `You joined ${invite.calendarName}.`
        : `Invitation to ${invite.calendarName} declined.`,
    )
    goTo('/calendar')
  }

  const isClientReview = typeof route === 'object' && route?.name === 'clientReview'
  const isCalendarInvite = typeof route === 'object' && route?.name === 'calendarInvite'
  const isCalendarRoute = route === 'calendar' || isCalendarInvite

  useEffect(() => {
    if (route !== 'calendar') {
      calendarAuthPromptedRef.current = false
      return
    }
    if (user) {
      calendarAuthPromptedRef.current = false
      return
    }
    if (!calendarAuthPromptedRef.current) {
      calendarAuthPromptedRef.current = true
      setAuthMode('signin')
    }
  }, [route, user])

  const activeGuestChat = useMemo(() => {
    if (!sessionId || !messages.length) return null
    return {
      sessionId,
      name: cleanChatName(chatName) || defaultChatNameFromMessages(messages),
      messages,
      analysis: analysisRecord?.analysis ?? null,
      analysisText: analysisRecord?.text ?? '',
      preview: messages[messages.length - 1]?.text || '',
      messageCount: messages.length,
    }
  }, [sessionId, messages, chatName, analysisRecord])

  return (
    <div className="min-h-screen overflow-x-hidden bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      {!isCalendarRoute && (
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled || menuOpen || route !== 'home'
            ? 'border-b border-line/80 bg-paper/88 shadow-[0_8px_30px_-22px_rgba(16,38,61,0.45)] backdrop-blur-xl'
            : 'bg-transparent'
        }`}
      >
        <nav
          aria-label="Main navigation"
          className="mx-auto flex h-[74px] max-w-7xl items-center justify-between px-5 sm:px-8"
        >
          <a
            href="/"
            className="group flex shrink-0 items-center gap-2 sm:gap-2.5"
            onClick={(event) => {
              event.preventDefault()
              goTo('/')
            }}
          >
            <LogoMark className="h-7 w-auto shrink-0 transition-transform duration-300 group-hover:-rotate-2 sm:h-9" />
            <span className="font-display text-[19px] font-semibold tracking-[-0.02em] text-strong min-[375px]:text-[20px] sm:text-[25px]">
              BriefReady
            </span>
          </a>

          {!isClientReview && (
            <div className="hidden items-center gap-8 lg:flex">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={`/${link.href}`}
                  onClick={(event) => {
                    event.preventDefault()
                    goToSection(link.href.slice(1))
                  }}
                  className="text-sm font-semibold text-muted transition-colors hover:text-strong"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="/calendar"
                onClick={(event) => {
                  event.preventDefault()
                  goTo('/calendar')
                }}
                className={`inline-flex items-center gap-1.5 text-sm font-semibold transition-colors ${
                  route === 'calendar' ? 'text-teal' : 'text-muted hover:text-strong'
                }`}
              >
                <CalendarDots size={17} weight="bold" />
                Calendar
              </a>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-3">
            {isClientReview ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-surface/80 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.15em] text-teal">
                <ShieldCheck size={14} weight="fill" />
                Client review
              </span>
            ) : (
              <>
                <ThemeToggle />
                <UserMenu
                  user={user}
                  onOpenAuth={openAuth}
                  onSignOut={handleSignOut}
                  onNewBrief={handleStartNew}
                  onOpenCalendar={() => goTo('/calendar')}
                  onOpenChangePassword={() => setPasswordDialogOpen(true)}
                />
                <button
                  type="button"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface/80 text-strong lg:hidden"
                  aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                >
                  {menuOpen ? <X size={22} weight="bold" /> : <List size={22} weight="bold" />}
                </button>
              </>
            )}
          </div>
        </nav>

        {menuOpen && !isClientReview && (
          <div className="border-t border-line bg-paper/95 px-5 py-5 backdrop-blur-xl lg:hidden">
            <div className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={`/${link.href}`}
                  onClick={(event) => {
                    event.preventDefault()
                    goToSection(link.href.slice(1))
                  }}
                  className="rounded-xl px-3 py-3 text-base font-semibold text-strong transition hover:bg-soft"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="/calendar"
                onClick={(event) => {
                  event.preventDefault()
                  goTo('/calendar')
                }}
                className="flex items-center gap-2 rounded-xl px-3 py-3 text-base font-semibold text-strong transition hover:bg-soft"
              >
                <CalendarDots size={19} weight="bold" />
                Calendar
              </a>
            </div>
          </div>
        )}
      </header>
      )}

      <main id="main">
        {route === 'start' ? (
          <StartPage
            user={user}
            initialText={messages.map((message) => message.text).join('\n\n')}
            activeChat={user ? null : activeGuestChat}
            chatsVersion={chatsVersion}
            onOpenAuth={openAuth}
            onGoHome={() => goTo('/')}
            onReviewRequest={handleReviewRequest}
            onOpenChat={handleOpenChat}
            onChatTrashed={handleChatTrashed}
          />
        ) : route === 'review' ? (
          <ReviewPage
            sessionId={sessionId}
            messages={messages}
            sessionReady={sessionReady}
            sessionError={sessionError}
            user={user}
            captchaToken={reviewCaptchaToken}
            onCaptchaTokenChange={setReviewCaptchaToken}
            chatName={chatName}
            analysisRecord={analysisRecord}
            autosaveStatus={autosaveStatus}
            autosaveError={autosaveError}
            onOpenAuth={openAuth}
            onAddMessage={handleAddMessage}
            onEditMessage={handleUpdateMessage}
            onChatNameChange={handleChatNameChange}
            onAnalysisChange={handleAnalysisChange}
            onStartNew={handleStartNew}
          />
        ) : route === 'calendar' ? (
          user ? (
            <Suspense
              fallback={
                <div className="grid min-h-screen place-items-center bg-paper px-4">
                  <div className="flex items-center gap-3 text-sm font-semibold text-muted">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal border-t-transparent" />
                    Opening your workspace…
                  </div>
                </div>
              }
            >
              <CalendarWorkspace
                user={user}
                onLogout={handleSignOut}
                onBackHome={() => goTo('/')}
              />
            </Suspense>
          ) : (
            <CalendarGate onOpenAuth={openAuth} onBackHome={() => goTo('/')} />
          )
        ) : isCalendarInvite && route?.token ? (
          <InvitePage
            token={route.token}
            user={user}
            onOpenAuth={openAuth}
            onLogout={handleSignOut}
            onResponded={handleCalendarInviteResponded}
            onBackHome={() => goTo('/')}
          />
        ) : isClientReview ? (
          <ClientReviewPage token={route.token} />
        ) : route === 'privacy' ? (
          <PrivacyPage onGoHome={() => goTo('/')} onOpenTerms={() => goTo('/terms')} />
        ) : route === 'terms' ? (
          <TermsPage onGoHome={() => goTo('/')} onOpenPrivacy={() => goTo('/privacy')} />
        ) : (
          <>
        {/* HERO */}
        <section id="top" className="relative overflow-hidden pb-14 pt-32 sm:pt-36 lg:pb-20 lg:pt-40">
          <div className="pointer-events-none absolute inset-0">
            <div className="paper-grid absolute inset-x-0 top-0 h-[420px] opacity-45 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
            <div className="absolute -right-32 top-24 h-[420px] w-[420px] rounded-full bg-glow-teal blur-3xl opacity-60" />
            <div className="absolute -left-24 top-56 h-[300px] w-[300px] rounded-full bg-glow-amber blur-3xl opacity-50" />
          </div>

          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10">
            <div>
              <Reveal>
                <div className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-surface/80 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-teal shadow-sm backdrop-blur">
                  <span className="h-2 w-2 rounded-full bg-teal" />
                  Zero silent assumptions
                </div>
              </Reveal>

              <Reveal delay={80}>
                <h1 className="mt-6 max-w-[720px] font-display text-[44px] font-semibold leading-[1.04] tracking-[-0.035em] text-strong sm:text-[58px] lg:text-[66px] text-balance">
                  Turn vague client requests into{' '}
                  <span className="relative inline-block text-teal">
                    clear, confident briefs.
                    <UnderlineScribble className="absolute -bottom-2 left-0 h-3 w-full text-[#e3b45a]" />
                  </span>
                </h1>
              </Reveal>

              <Reveal delay={150}>
                <p className="mt-7 max-w-[590px] text-[16.5px] leading-7 text-muted sm:text-[17.5px] sm:leading-8 text-pretty">
                  Paste one messy message from WhatsApp, Slack, or email. BriefReady shows what is
                  confirmed, what is unclear, and what is missing — then writes the exact questions
                  to ask before you quote a price.
                </p>
              </Reveal>

              <Reveal delay={220}>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <a
                    href="/start"
                    onClick={(event) => {
                      event.preventDefault()
                      goTo('/start')
                    }}
                    className="group inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-navy/15 transition duration-300 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-xl hover:shadow-navy/20"
                  >
                    Get Started
                    <ArrowRight
                      size={18}
                      weight="bold"
                      className="transition-transform duration-300 group-hover:translate-x-0.5"
                    />
                  </a>
                  <a
                    href="#how-it-works"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-surface/80 px-6 py-3.5 text-sm font-bold text-strong transition duration-300 hover:-translate-y-0.5 hover:border-teal/50 hover:bg-surface"
                  >
                    See how it works
                    <CaretDown size={16} weight="bold" />
                  </a>
                </div>
              </Reveal>

              <Reveal delay={290}>
                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
                  {['Guest mode available', '24-hour temporary sessions', 'Exact quote verification'].map(
                    (item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted"
                      >
                        <CheckCircle size={16} weight="fill" className="text-confirmed" />
                        {item}
                      </span>
                    ),
                  )}
                </div>
                <p className="mt-6 flex items-center gap-2 text-xs font-medium text-muted">
                  <UsersThree size={16} className="text-teal" />
                  Built for freelancers, small teams, and student builders.
                </p>
              </Reveal>
            </div>

            <Reveal delay={180} className="relative">
              <div className="relative mx-auto max-w-[590px]">
                <div className="absolute -inset-4 -z-10 rounded-[42px] border border-line/70 bg-soft/60" />
                <div className="relative overflow-hidden rounded-[34px] border border-line bg-surface/60 p-2 backdrop-blur-sm soft-shadow">
                  <div className="paper-grid relative overflow-hidden rounded-[27px] bg-soft/80">
                    <HeroScene className="h-auto w-full" />
                  </div>
                </div>
                <div className="absolute -left-3 bottom-4 hidden -rotate-3 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-sm text-blue shadow-sm sm:flex">
                  <span className="font-hand text-lg">client words stay visible</span>
                  <SmallArrowDoodle className="h-5 w-8 -rotate-12 text-blue" />
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal delay={120} className="relative mx-auto mt-14 max-w-7xl px-5 sm:px-8 lg:mt-16">
            <div className="grid overflow-hidden rounded-2xl border border-line bg-surface/75 text-sm font-semibold text-muted backdrop-blur sm:grid-cols-2 lg:grid-cols-5">
              {[
                ['bg-confirmed', 'Confirmed with exact quotes'],
                ['bg-unclear', 'Unclear words flagged'],
                ['bg-missing', 'Missing decisions surfaced'],
                ['bg-teal', 'Draft written from facts only'],
                ['bg-blue', '4–7 prioritised questions'],
              ].map(([color, label], index) => (
                <div
                  key={label}
                  className={`flex items-center gap-2.5 px-4 py-3.5 ${
                    index > 0 ? 'border-t border-line sm:border-l sm:border-t-0' : ''
                  }`}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${color}`} />
                  <span className="text-[12.5px] leading-5">{label}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        {/* PROBLEM */}
        <section className="border-y border-line bg-surface py-20 dark:bg-band sm:py-24 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
            <Reveal>
              <SectionLabel tone="amber">The hidden cost of a vague message</SectionLabel>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-strong sm:text-5xl text-balance">
                Five missing decisions can hide inside one short message.
              </h2>
              <p className="mt-6 max-w-xl text-base leading-7 text-muted">
                When a request is incomplete, builders guess to give a fast price. Generic AI tools
                invent details to make the summary look complete. Both create a gap between what
                the client meant and what gets built.
              </p>

              <div className="mt-8 space-y-3">
                {[
                  ['Inaccurate estimates', 'Time and cost quoted on fuzzy assumptions.'],
                  ['Scope creep', 'Extra requests appear because boundaries were never written down.'],
                  ['Unpaid rework', 'Hours lost redoing work that missed the unstated picture.'],
                ].map(([title, text], index) => (
                  <div key={title} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-missing-bg text-xs font-bold text-missing">
                      {index + 1}
                    </span>
                    <p className="text-sm leading-6 text-ink">
                      <span className="font-bold text-strong">{title}.</span>{' '}
                      <span className="text-muted">{text}</span>
                    </p>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal delay={120}>
              <div className="relative rounded-[30px] border border-line bg-paper p-5 dark:bg-surface sm:p-7 soft-shadow">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    <ChatCircleDots size={17} className="text-blue" />
                    One message
                  </p>
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-unclear-bg px-2.5 py-1 text-[11px] font-bold text-unclear">
                    <WarningCircle size={13} weight="fill" />
                    3 vague phrases found
                  </span>
                </div>

                <div className="mt-4 rounded-2xl rounded-tl-md border border-line bg-surface p-4 text-[15px] leading-7 text-ink dark:bg-soft soft-shadow sm:p-5">
                  “Can you build a{' '}
                  <mark className="quote-mark quote-mark-active">modern</mark> website for my bakery{' '}
                  <mark className="quote-mark quote-mark-active">quickly</mark>? Keep it simple.”
                </div>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-line" />
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-teal dark:bg-soft">
                    BriefReady sorts it
                    <ArrowRight size={13} weight="bold" />
                  </span>
                  <div className="h-px flex-1 bg-line" />
                </div>

                <div className="space-y-3">
                  <div className="rounded-2xl border border-confirmed/20 bg-confirmed-bg p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-confirmed">
                      Confirmed
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-ink">
                      <span className="rounded-lg bg-surface/75 px-2.5 py-1.5 dark:bg-soft">
                        “website for my bakery”
                      </span>
                      <span className="rounded-lg bg-surface/75 px-2.5 py-1.5 dark:bg-soft">
                        “before next month”
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-unclear/20 bg-unclear-bg p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-unclear">
                      Unclear
                    </p>
                    <p className="mt-2 text-sm leading-6 text-ink/80">
                      <span className="font-semibold text-strong">“modern”</span> — which style?{' '}
                      <span className="font-semibold text-strong">“simple”</span> — what limits?{' '}
                      <span className="font-semibold text-strong">“quickly”</span> — which exact date?
                    </p>
                  </div>

                  <div className="rounded-2xl border border-missing/20 bg-missing-bg p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-missing">
                      Missing
                    </p>
                    <p className="mt-2 text-sm leading-6 text-ink/80">
                      Page count · required features · content owner · domain & hosting · definition
                      of done
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-right font-hand text-xl text-blue">
                  clarity before the quote ✦
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-24 lg:py-28">
          <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[0.78fr_1.22fr]">
            <Reveal className="lg:sticky lg:top-28 lg:self-start">
              <SectionLabel>How it works</SectionLabel>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-strong sm:text-5xl text-balance">
                From messy message to confident next step.
              </h2>
              <p className="mt-6 max-w-md text-base leading-7 text-muted">
                Six simple steps take you from a copy-pasted chat message to a source-grounded brief
                and a polite list of questions you can send right away.
              </p>

              <div className="mt-8 rounded-2xl border border-navy/10 bg-navy p-5 text-white soft-shadow">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#f4d78c]">
                    <Sparkle size={20} weight="fill" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/55">
                      The golden rule
                    </p>
                    <p className="mt-1 font-display text-xl leading-7 text-white">
                      Never present a guess as a fact.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>

            <div className="relative">
              <div className="absolute bottom-8 left-[23px] top-8 hidden w-px bg-line sm:block" />
              <div className="space-y-4">
                {[
                  {
                    title: 'Paste the project request',
                    text: 'Copy the exact message from WhatsApp, Slack, Discord, or email. Or load a built-in sample to test the whole flow instantly.',
                    icon: ChatCircleDots,
                  },
                  {
                    title: 'View the original side by side',
                    text: 'The client’s words stay visible on the left. The structured BriefReady review appears on the right — never replacing the source.',
                    icon: Eye,
                  },
                  {
                    title: 'Review three clear labels',
                    text: 'Confirmed facts quote the exact words. Unclear vague phrases are explained. Missing decisions are listed as gaps instead of being filled in.',
                    icon: ListChecks,
                  },
                  {
                    title: 'Inspect the draft brief & checklist',
                    text: 'A clean Draft Project Brief and Deliverables Checklist are built only from confirmed facts. Every unresolved field says “To be confirmed.”',
                    icon: FileText,
                  },
                  {
                    title: 'Get prioritised client questions',
                    text: 'A short list of 4–7 polite questions is ranked High, Medium, and Low priority so the biggest blockers are asked first.',
                    icon: Target,
                  },
                  {
                    title: 'Edit inline and copy',
                    text: 'Change any line, add your own notes, then copy the brief, checklist, or client questions as plain text or Markdown.',
                    icon: Copy,
                  },
                ].map((step, index) => {
                  const Icon = step.icon
                  return (
                    <Reveal key={step.title} delay={index * 60}>
                      <div className="group relative flex gap-4 rounded-2xl border border-line bg-surface p-5 soft-shadow transition duration-300 hover:-translate-y-0.5 hover:border-teal/35 sm:p-6">
                        <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-teal/20 bg-teal-tint text-teal transition group-hover:bg-teal-solid group-hover:text-white">
                          <Icon size={22} weight="duotone" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                              Step {index + 1}
                            </span>
                            <h3 className="font-display text-[22px] font-semibold leading-7 text-strong">
                              {step.title}
                            </h3>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
                        </div>
                      </div>
                    </Reveal>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES BENTO */}
        <section id="features" className="scroll-mt-20 border-y border-line bg-surface py-20 dark:bg-band sm:py-24 lg:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal className="mx-auto max-w-2xl text-center">
              <SectionLabel tone="blue">Built for clarity</SectionLabel>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-strong sm:text-5xl text-balance">
                Everything you need to scope with confidence.
              </h2>
              <p className="mt-5 text-base leading-7 text-muted">
                BriefReady does not try to replace your judgment. It surfaces the missing decisions
                before work starts, so your judgment is grounded in facts.
              </p>
            </Reveal>

            <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
              <Reveal className="lg:col-span-3">
                <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-soft text-blue">
                      <ChatCircleDots size={22} weight="duotone" />
                    </span>
                    <h3 className="font-display text-2xl font-semibold text-strong">
                      Original wording always visible
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    BriefReady keeps the client’s exact pasted message beside the review. You can
                    always check the source before trusting a summary.
                  </p>
                  <div className="mt-auto grid gap-2 pt-5 sm:grid-cols-2">
                    <div className="rounded-xl border border-line bg-surface px-3 py-2.5 text-xs leading-5 text-ink dark:bg-soft">
                      <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Original
                      </span>
                      “build a modern website for my bakery quickly”
                    </div>
                    <div className="rounded-xl border border-teal/20 bg-surface px-3 py-2.5 text-xs leading-5 text-ink dark:bg-soft">
                      <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.14em] text-teal">
                        Structured
                      </span>
                      Goal · Style · Timeline · Content owner
                    </div>
                  </div>
                </article>
              </Reveal>

              <Reveal delay={70} className="lg:col-span-3">
                <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-confirmed-tint text-confirmed">
                      <ListChecks size={22} weight="duotone" />
                    </span>
                    <h3 className="font-display text-2xl font-semibold text-strong">
                      Three-way requirement classifier
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    Every point gets a clear status with exact quotes — so anyone can scan the gaps
                    in under five seconds.
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-confirmed-bg px-3 py-1.5 text-xs font-bold text-confirmed">
                      <CheckCircle size={14} weight="fill" /> Confirmed
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-unclear-bg px-3 py-1.5 text-xs font-bold text-unclear">
                      <WarningCircle size={14} weight="fill" /> Unclear
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-missing-bg px-3 py-1.5 text-xs font-bold text-missing">
                      <span className="h-2 w-2 rounded-full bg-missing" /> Missing
                    </span>
                  </div>
                </article>
              </Reveal>

              <Reveal delay={110} className="lg:col-span-2">
                <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-unclear-bg text-unclear">
                    <WarningCircle size={22} weight="duotone" />
                  </span>
                  <h3 className="mt-4 font-display text-[22px] font-semibold leading-7 text-strong">
                    Vague-term detector
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Flags words like “modern”, “simple”, “ASAP” and “quickly” with a plain-English
                    reason to clarify.
                  </p>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    {['modern', 'simple', 'ASAP', 'quickly'].map((word) => (
                      <span
                        key={word}
                        className="rounded-lg bg-unclear-bg px-2 py-1 text-[11px] font-bold text-unclear"
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                </article>
              </Reveal>

              <Reveal delay={160} className="lg:col-span-2">
                <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-tint text-unclear">
                    <ClipboardText size={22} weight="duotone" />
                  </span>
                  <h3 className="mt-4 font-display text-[22px] font-semibold leading-7 text-strong">
                    Strict “To be confirmed” markers
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Unresolved fields are never filled with a guess. They stay visibly open until
                    the client answers.
                  </p>
                  <div className="mt-auto space-y-1.5 pt-4 text-xs font-semibold">
                    <p className="flex items-center gap-2 text-ink/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-confirmed" /> Goal · confirmed
                    </p>
                    <p className="flex items-center gap-2 text-unclear">
                      <span className="h-1.5 w-1.5 rounded-full border border-dashed border-unclear" />
                      Pages · To be confirmed
                    </p>
                    <p className="flex items-center gap-2 text-unclear">
                      <span className="h-1.5 w-1.5 rounded-full border border-dashed border-unclear" />
                      Launch date · To be confirmed
                    </p>
                  </div>
                </article>
              </Reveal>

              <Reveal delay={210} className="lg:col-span-2">
                <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-tint text-blue">
                    <Target size={22} weight="duotone" />
                  </span>
                  <h3 className="mt-4 font-display text-[22px] font-semibold leading-7 text-strong">
                    Prioritised client questions
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Short, polite questions ranked by impact — blockers first, style preferences
                    last.
                  </p>
                  <div className="mt-auto space-y-1.5 pt-4">
                    {[
                      ['High', 'bg-missing-bg text-missing', '80%'],
                      ['Medium', 'bg-unclear-bg text-unclear', '55%'],
                      ['Low', 'bg-confirmed-bg text-confirmed', '35%'],
                    ].map(([label, tone, width]) => (
                      <div key={label} className="flex items-center gap-2">
                        <span className={`w-14 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${tone}`}>
                          {label}
                        </span>
                        <span className="h-1.5 rounded-full bg-soft" style={{ width }}>
                          <span className={`block h-1.5 rounded-full ${tone.split(' ')[1].replace('text-', 'bg-')}`} />
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              </Reveal>

              <Reveal delay={260} className="lg:col-span-3">
                <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow sm:flex-row sm:gap-6">
                  <div className="flex-1">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-confirmed-tint text-confirmed">
                      <PencilSimple size={22} weight="duotone" />
                    </span>
                    <h3 className="mt-4 font-display text-[22px] font-semibold leading-7 text-strong">
                      Inline editing & one-click copy
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      Edit every line in the brief, checklist, or questions. Copy clean plain text
                      or Markdown when it sounds right.
                    </p>
                  </div>
                  <div className="mt-4 flex shrink-0 flex-col justify-center gap-2 sm:mt-0 sm:w-44">
                    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink shadow-sm dark:bg-soft">
                      Draft brief · edited
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white">
                      Copy brief
                      <span className="inline-flex items-center gap-1 text-white">
                        <Check size={13} weight="bold" /> Copied
                      </span>
                    </div>
                  </div>
                </article>
              </Reveal>

              <Reveal delay={310} className="lg:col-span-3">
                <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow sm:flex-row sm:gap-6">
                  <div className="flex-1">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-tint text-blue">
                      <Lightning size={22} weight="duotone" />
                    </span>
                    <h3 className="mt-4 font-display text-[22px] font-semibold leading-7 text-strong">
                      Open demo access & samples
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      No account wall. Try the full flow immediately with built-in sample requests
                      for websites, apps, and stores. Sign in later when you want to save a draft.
                    </p>
                  </div>
                  <div className="mt-4 flex shrink-0 flex-col justify-center gap-1.5 sm:mt-0 sm:w-44">
                    {['Bakery website', 'Gym mobile app', 'Clothing store'].map((name) => (
                      <span
                        key={name}
                        className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-strong dark:bg-soft"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </article>
              </Reveal>
            </div>
          </div>
        </section>

        {/* INTERACTIVE EXAMPLE */}
        <section id="example" className="scroll-mt-20 py-20 sm:py-24 lg:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal className="mx-auto max-w-2xl text-center">
              <SectionLabel>Interactive example</SectionLabel>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-strong sm:text-5xl text-balance">
                Paste a request. See the gaps instantly.
              </h2>
              <p className="mt-5 text-base leading-7 text-muted">
                This is a live preview of the BriefReady workspace. Try the sample messages, switch
                between the draft brief, checklist, and client questions, and click any quoted item
                to trace it back to the client’s own words.
              </p>
            </Reveal>
            <Reveal delay={120} className="mt-12">
              <InteractiveDemo />
            </Reveal>
          </div>
        </section>

        {/* WHO IT'S FOR */}
        <section className="border-y border-line bg-surface py-20 dark:bg-band sm:py-24 lg:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal className="max-w-2xl">
              <SectionLabel tone="amber">Who it’s for</SectionLabel>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-strong sm:text-5xl text-balance">
                Built for the people who turn ideas into working products.
              </h2>
            </Reveal>

            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: User,
                  title: 'Independent freelancers',
                  text: 'You talk directly to non-technical clients. BriefReady helps you ask the right questions before you give a price or timeline.',
                  accent: 'text-blue bg-blue-tint',
                },
                {
                  icon: UsersThree,
                  title: 'Small teams & agencies',
                  text: 'Everyone sees one shared view of confirmed facts and open gaps — instead of three people reading the same email differently.',
                  accent: 'text-teal bg-teal/10',
                },
                {
                  icon: GraduationCap,
                  title: 'Students & new builders',
                  text: 'Learn to spot vague scope early and ask confident, structured questions on your first client or hackathon projects.',
                  accent: 'text-unclear bg-amber-tint',
                },
              ].map((card, index) => {
                const Icon = card.icon
                return (
                  <Reveal key={card.title} delay={index * 80}>
                    <article className="card-hover flex h-full flex-col rounded-[26px] border border-line bg-paper p-6 dark:bg-surface soft-shadow">
                      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${card.accent}`}>
                        <Icon size={24} weight="duotone" />
                      </div>
                      <h3 className="mt-5 font-display text-2xl font-semibold text-strong">
                        {card.title}
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-muted">{card.text}</p>
                      <p className="mt-auto pt-5 font-hand text-lg text-blue">
                        clarity before commitment
                      </p>
                    </article>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>

        {/* TRUST / ABOUT */}
        <section
          id="about"
          className="scroll-mt-20 relative overflow-hidden bg-navy py-20 text-white sm:py-24 lg:py-28"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />
          <div className="pointer-events-none absolute -right-24 top-10 h-[360px] w-[360px] rounded-full bg-teal/20 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
            <Reveal>
              <SectionLabel tone="light">Responsible by design</SectionLabel>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl text-balance">
                Zero silent assumptions. Built into every step.
              </h2>
              <p className="mt-6 max-w-lg text-base leading-7 text-white/70">
                The goal is not to replace human judgment. It is to surface the missing decisions
                before work starts, so builders and clients start from the same picture.
              </p>
              <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm">
                <Quotes size={26} className="text-[#f4d78c]" weight="fill" />
                <p className="mt-2 font-display text-2xl leading-8 text-white">
                  “AI output can be wrong. Quote verification and human review reduce that risk.”
                </p>
                <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                  The BriefReady approach
                </p>
              </div>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  icon: ShieldCheck,
                  title: 'No invented facts',
                  text: 'If the client did not say it, BriefReady does not pretend it is true. Open items stay open.',
                },
                {
                  icon: Quotes,
                  title: 'Exact quote verification',
                  text: 'Every Confirmed and Unclear item is checked against the exact original message.',
                },
                {
                  icon: Eye,
                  title: 'Human oversight',
                  text: 'You review and edit every line before anything is copied and sent to the client.',
                },
                {
                  icon: LockKey,
                  title: 'You control what persists',
                  text: 'Guest reviews expire automatically. Only signed-in drafts and saved results are written to your account.',
                },
              ].map((card, index) => {
                const Icon = card.icon
                return (
                  <Reveal key={card.title} delay={index * 70}>
                    <article className="card-hover h-full rounded-2xl border border-white/10 bg-white/[0.065] p-5 backdrop-blur-sm">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#bfe3e9]">
                        <Icon size={21} weight="duotone" />
                      </div>
                      <h3 className="mt-4 font-display text-xl font-semibold text-white">
                        {card.title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-white/65">{card.text}</p>
                    </article>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>

        {/* BUY US A COFFEE */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal>
              <div className="relative overflow-hidden rounded-[32px] border border-cream-line bg-cream p-7 sm:p-10 lg:p-12">
                <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-cream-glow/70 blur-2xl" />
                <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center">
                  <CoffeeDoodle className="h-32 w-36 shrink-0 sm:h-36 sm:w-40" />
                  <div className="flex-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-unclear ring-1 ring-cream-line">
                      <Heart size={13} weight="fill" />
                      Support the builders
                    </span>
                    <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.025em] text-strong sm:text-[44px] text-balance">
                      Enjoying BriefReady? Buy us a coffee.
                    </h2>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-ink/70">
                      If BriefReady saves you time on your next project scoping call, you can
                      support the two creators with a coffee. It helps us keep polishing the
                      product and keeping the demo free and open.
                    </p>
                    <p className="mt-3 text-xs font-semibold text-ink/50">
                      One-time support · no subscription
                    </p>
                  </div>
                  <a
                    href={COFFEE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#a86400] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#a86400]/20 transition duration-300 hover:-translate-y-0.5 hover:bg-[#8d5400]"
                  >
                    <Coffee size={18} weight="duotone" />
                    Buy us a coffee
                  </a>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="pb-20 pt-4 sm:pb-24 lg:pb-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal>
              <div className="relative overflow-hidden rounded-[36px] bg-navy px-6 py-16 text-center text-white sm:px-12 sm:py-20">
                <div
                  className="pointer-events-none absolute inset-0 opacity-40"
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)',
                    backgroundSize: '26px 26px',
                  }}
                />
                <div className="pointer-events-none absolute -left-16 -top-20 h-72 w-72 rounded-full bg-teal/30 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -right-12 h-72 w-72 rounded-full bg-blue/40 blur-3xl" />
                <div className="relative">
                  <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white/75">
                    <Sparkle size={13} weight="fill" className="text-[#f4d78c]" />
                    Clarify before you commit
                  </p>
                  <h2 className="mx-auto mt-6 max-w-3xl font-display text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-white sm:text-6xl text-balance">
                    Clarify first.
                    <br />
                    Build with confidence.
                  </h2>
                  <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-white/70">
                    Turn one vague client message into a source-grounded brief, an honest checklist,
                    and the right questions to ask.
                  </p>
                  <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                    <a
                      href="/start"
                      onClick={(event) => {
                        event.preventDefault()
                        goTo('/start')
                      }}
                      className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold text-[#16324f] transition duration-300 hover:-translate-y-0.5 hover:bg-[#eaf4f6]"
                    >
                      Get Started
                      <ArrowRight
                        size={18}
                        weight="bold"
                        className="transition-transform group-hover:translate-x-0.5"
                      />
                    </a>
                    <a
                      href="#example"
                      className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-bold text-white transition duration-300 hover:bg-white/10"
                    >
                      Try a Sample Request
                    </a>
                  </div>
                  <p className="mt-6 text-xs font-medium text-white/50">
                    No login needed. Works right in your browser. Sign in only to save.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
          </>
        )}
      </main>

      {/* FOOTER */}
      {route !== 'review' && !isClientReview && !isCalendarRoute && (
      <footer className="bg-navy-deep pb-8 pt-16 text-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.65fr_1.2fr]">
            <div>
              <a
                href="/"
                className="inline-flex items-center gap-3"
                onClick={(event) => {
                  event.preventDefault()
                  goTo('/')
                }}
              >
                <LogoMark className="h-10 w-auto shrink-0" onDark />
                <span className="font-display text-[25px] font-semibold tracking-[-0.02em] text-white">
                  BriefReady
                </span>
              </a>
              <p className="mt-4 max-w-sm text-sm leading-6 text-white/60">
                Turn vague client requests into clear, source-grounded project briefs and
                prioritised questions — before work starts.
              </p>
              <p className="mt-4 font-hand text-xl text-[#f4d78c]">
                Never present a guess as a fact.
              </p>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">
                Explore
              </p>
              <ul className="mt-4 space-y-2.5 text-sm font-semibold">
                {navLinks.map((link) => (
                  <li key={link.href}>
                    <a
                      href={`/${link.href}`}
                      onClick={(event) => {
                        event.preventDefault()
                        goToSection(link.href.slice(1))
                      }}
                      className="text-white/70 transition hover:text-white"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">
                Built by
              </p>
              <div className="mt-4 space-y-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-solid text-sm font-bold text-white">
                    PV
                  </span>
                  <div>
                    <p className="font-semibold text-white">Pranav Vasankar</p>
                    <p className="mt-0.5 text-xs leading-5 text-white/55">
                      Team Lead, Backend &amp; Analysis Engine Developer
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e3b45a] text-sm font-bold text-[#16324f]">
                    MW
                  </span>
                  <div>
                    <p className="font-semibold text-white">Manasvi Waghmare</p>
                    <p className="mt-0.5 text-xs leading-5 text-white/55">
                      Frontend Developer &amp; UI/UX Designer
                    </p>
                  </div>
                </div>
              </div>
              <p className="mt-5 border-t border-white/10 pt-4 text-xs leading-5 text-white/45">
                Created with care for freelancers, small teams, and student builders.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2027 BriefReady. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold">
              <a
                href="/privacy"
                onClick={(event) => {
                  event.preventDefault()
                  goTo('/privacy')
                }}
                className={`transition hover:text-white ${route === 'privacy' ? 'text-white' : 'text-white/60'}`}
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(event) => {
                  event.preventDefault()
                  goTo('/terms')
                }}
                className={`transition hover:text-white ${route === 'terms' ? 'text-white' : 'text-white/60'}`}
              >
                Terms &amp; Conditions
              </a>
              <a href={`mailto:pranav.vasankar@gmail.com`} className="text-white/60 transition hover:text-white">
                pranav.vasankar@gmail.com
              </a>
            </div>
            <p className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" />
              Clarify first. Build with confidence.
            </p>
          </div>
        </div>
      </footer>
      )}

      {authMode && (
        <AuthDialog
          mode={authMode}
          initialEmail={authPrefillEmail}
          onModeChange={setAuthMode}
          onClose={closeAuth}
          onAuthenticated={handleAuthenticated}
        />
      )}

      <ChangePasswordDialog
        open={passwordDialogOpen}
        onClose={() => setPasswordDialogOpen(false)}
        user={user}
      />

      {signOutNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-[110] flex w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-confirmed/25 bg-surface px-4 py-3 text-sm font-semibold text-strong shadow-[0_24px_60px_-20px_rgba(16,38,61,0.45)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-confirmed-bg text-confirmed">
            <CheckCircle size={19} weight="fill" />
          </span>
          <p className="min-w-0 flex-1 leading-5">{signOutNotice}</p>
          <button
            type="button"
            onClick={() => setSignOutNotice('')}
            aria-label="Dismiss sign out message"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-soft hover:text-strong"
          >
            <X size={15} weight="bold" />
          </button>
        </div>
      )}
    </div>
  )
}

export default App
