import { ArrowLeft, CalendarDots, SignIn, UserPlus } from '@phosphor-icons/react'

export default function CalendarGate({ onOpenAuth, onBackHome }) {
  return (
    <div className="auth-page grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-[28px] border border-line bg-surface p-7 text-center shadow-[0_30px_80px_-40px_rgba(16,38,61,0.45)] sm:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-teal-tint text-teal">
          <CalendarDots size={28} weight="fill" />
        </span>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-teal">
          BriefReady Calendar
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-strong">
          Sign in to open your calendar
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Calendars are private to your BriefReady account. Sign in with the same email to view
          shared calendars, manage events, and accept invitations.
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onOpenAuth('signin')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover"
          >
            <SignIn size={16} weight="bold" />
            Sign in to BriefReady
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 py-3 text-sm font-bold text-strong transition hover:border-teal/40 hover:text-teal"
          >
            <UserPlus size={16} weight="bold" />
            Create an account
          </button>
        </div>

        <button
          type="button"
          onClick={onBackHome}
          className="mt-5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-muted transition hover:text-strong"
        >
          <ArrowLeft size={14} weight="bold" />
          Back to BriefReady
        </button>
      </div>
    </div>
  )
}
