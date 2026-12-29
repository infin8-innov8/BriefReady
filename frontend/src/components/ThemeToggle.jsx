import { useEffect, useState } from 'react'
import { applyTheme, storeTheme } from '../theme'

function SunGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-full w-full" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4.6" fill="#e8872b" />
      <circle cx="12" cy="12" r="3.4" fill="#ffd27a" />
      <g stroke="#e8872b" strokeWidth="1.9" strokeLinecap="round">
        <path d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5" />
      </g>
    </svg>
  )
}

function MoonGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-full w-full" fill="none" aria-hidden="true">
      <path
        d="M15.6 3.9a8.2 8.2 0 1 0 4.5 12.4 6.7 6.7 0 0 1-4.5-12.4Z"
        fill="#f4d78c"
      />
      <circle cx="8.6" cy="9.1" r="1" fill="#d9b767" opacity="0.7" />
      <circle cx="11.4" cy="14.7" r="0.8" fill="#d9b767" opacity="0.65" />
    </svg>
  )
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light',
  )
  const isDark = theme === 'dark'

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function handleToggle(event) {
    const nextTheme = isDark ? 'light' : 'dark'
    storeTheme(nextTheme)
    const commit = () => {
      applyTheme(nextTheme)
      setTheme(nextTheme)
    }

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (document.startViewTransition && !reduceMotion) {
      try {
        const x = event.clientX || window.innerWidth - 48
        const y = event.clientY || 36
        const transition = document.startViewTransition(commit)
        transition.ready
          .then(() => {
            const radius = Math.hypot(
              Math.max(x, window.innerWidth - x),
              Math.max(y, window.innerHeight - y),
            )
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${radius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 560,
                easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
                pseudoElement: '::view-transition-new(root)',
              },
            )
          })
          .catch(() => {})
        return
      } catch {
        // Fall through to an instant theme change when view transitions are unavailable.
      }
    }
    commit()
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="theme-toggle group relative inline-flex h-[30px] w-12 shrink-0 items-center rounded-full border border-line p-[3px] transition duration-300 hover:border-teal-solid/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper sm:h-[34px] sm:w-[60px]"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 overflow-hidden rounded-full transition-colors duration-500 ${
          isDark
            ? 'bg-gradient-to-r from-[#0b1626] via-[#122a42] to-[#1c3d56]'
            : 'bg-gradient-to-r from-[#bfe9f2] via-[#f8e7b6] to-[#ffd79a]'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden rounded-full transition-opacity duration-500 ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span className="absolute left-[10px] top-[6px] h-[2px] w-[2px] rounded-full bg-white/90 shadow-[0_0_4px_rgba(255,255,255,0.8)]" />
        <span className="absolute left-[18px] top-[15px] h-[1.5px] w-[1.5px] rounded-full bg-[#bfe3e9]" />
        <span className="absolute left-[9px] top-[19px] h-[1.5px] w-[1.5px] rounded-full bg-white/70" />
        <span className="absolute right-[8px] top-[8px] h-[1.5px] w-[1.5px] rounded-full bg-white/75" />
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 left-0 right-0 h-[11px] transition-opacity duration-500 ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="absolute -left-1 bottom-[-5px] h-[10px] w-[26px] rounded-full bg-white/70" />
        <span className="absolute left-[14px] bottom-[-6px] h-[11px] w-[24px] rounded-full bg-white/55" />
      </span>
      <span
        aria-hidden="true"
        className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full shadow-[0_2px_6px_rgba(10,25,45,0.28)] transition-all duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          isDark
            ? 'translate-x-[16px] bg-[#182f48] ring-1 ring-white/15 sm:translate-x-[28px]'
            : 'translate-x-0 bg-gradient-to-br from-[#fff7df] to-[#ffe7ad] ring-1 ring-[#e8bc5f]/40'
        }`}
      >
        {isDark ? <MoonGlyph /> : <SunGlyph />}
      </span>
    </button>
  )
}
