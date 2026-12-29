export function LogoMark({ className = 'h-9 w-auto', onDark = false }) {
  const teal = onDark ? '#63c2d1' : 'var(--logo-teal)'
  const orange = onDark ? '#f5a54d' : 'var(--logo-orange)'

  return (
    <svg
      viewBox="23 8 240 124"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M123.12 100.17A49 49 0 1 1 131.83 57.32"
        stroke={teal}
        strokeWidth="19"
      />
      <path
        d="M155.46 53.24A49 49 0 1 1 163.96 101.5"
        stroke={orange}
        strokeWidth="19"
      />

      <g fill={teal}>
        <path d="M122.7 59.8C128 61.2 132 64.2 133.5 68.5C134.2 73.5 132.2 80 131 84.5C130.7 86.8 132.2 87.6 134.2 87.4C139 87.1 145 86.5 148.5 85.2C151.5 84.1 152.9 82.7 152.5 80.7C152.2 78.2 148.8 77 145.5 76.2C143.3 75 142.3 72.8 142 70.2C141.7 67.8 143.2 65.9 146 65.4L148.2 64.6C149.4 66 152.5 68.4 156 69.5C158.7 70.4 160.9 69.6 161.2 67.6C161.4 65.2 159 63.2 156 61.2C152 58.8 147 56.2 141 54.8Z" />
        <path
          d="M132 82.5C131.5 86 129.5 89.5 128 92.5"
          stroke={teal}
          strokeWidth="5.6"
          strokeLinecap="round"
        />
        <path
          d="M139 82.5C138.5 88 136.8 93 135.2 96"
          stroke={teal}
          strokeWidth="5.6"
          strokeLinecap="round"
        />
        <path
          d="M145.5 82.5C145 89 143.8 95 142.2 99"
          stroke={teal}
          strokeWidth="5.6"
          strokeLinecap="round"
        />
        <path
          d="M151 82C150.5 89 149.2 96 147.8 100.5"
          stroke={teal}
          strokeWidth="5.6"
          strokeLinecap="round"
        />
      </g>
      <path d="M122.7 59.8 141 54.8" stroke={teal} strokeWidth="4" />

      <g fill={orange}>
        <path d="M171.2 95.4C170.4 91.5 169.4 87.2 168.6 83C168.2 79.2 165 76.2 161 73.8C157 71.4 153 69.6 150 68.4C147.6 67.6 145.4 69 145.2 71.6C145 74.2 146.8 75.6 149.5 76.2C152.2 76.8 154.2 78.6 155.6 80.6C154.8 83.6 154.4 88 154.6 93C154.7 98.5 155.7 103.5 156.7 107.6Z" />
        <g transform="translate(126.2 66) rotate(-10)">
          <rect x="-3.7" y="-3.1" width="7.4" height="6.2" rx="3.1" />
        </g>
        <g transform="translate(125.4 73.5) rotate(-10)">
          <rect x="-3.7" y="-3.1" width="7.4" height="6.2" rx="3.1" />
        </g>
        <g transform="translate(124.7 81) rotate(-10)">
          <rect x="-3.7" y="-3.1" width="7.4" height="6.2" rx="3.1" />
        </g>
        <g transform="translate(124 88.5) rotate(-10)">
          <rect x="-3.7" y="-3.1" width="7.4" height="6.2" rx="3.1" />
        </g>
      </g>
      <path d="M171.2 95.4 156.7 107.6" stroke={orange} strokeWidth="4" />
    </svg>
  )
}

export function UnderlineScribble({ className = 'h-3 w-full' }) {
  return (
    <svg
      viewBox="0 0 280 18"
      className={className}
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M4 12C47 5 94 3 140 6c46 3 92 4 136-2"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M24 16c38-4 79-5 117-4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.45"
      />
    </svg>
  )
}

export function SmallArrowDoodle({ className = 'h-6 w-8' }) {
  return (
    <svg viewBox="0 0 42 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M3 13c10-8 22-10 34-5m0 0-7-5m7 5-8 4"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CoffeeDoodle({ className = 'h-36 w-40' }) {
  return (
    <svg viewBox="0 0 170 150" className={className} fill="none" aria-hidden="true">
      <g className="steam">
        <path
          d="M66 43c-6-8 6-11 0-20"
          stroke="var(--scene-unclear)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <g className="steam steam-delay">
        <path
          d="M86 38c-6-8 6-11 0-20"
          stroke="var(--scene-unclear)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <g className="steam">
        <path
          d="M106 43c-6-8 6-11 0-20"
          stroke="var(--scene-unclear)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <ellipse cx="86" cy="127" rx="53" ry="10" fill="var(--scene-saucer)" stroke="var(--scene-outline)" strokeWidth="2.4" />
      <path
        d="M49 66h73v30c0 15-12 25-27 25H76c-15 0-27-10-27-25V66Z"
        fill="var(--scene-cup)"
        stroke="var(--scene-outline)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M122 74h10c10 0 15 7 15 14s-6 14-16 14h-10"
        stroke="var(--scene-outline)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M58 83c14-4 36-4 51 0"
        stroke="var(--scene-band)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M72 103c6 5 20 5 27 0"
        stroke="var(--scene-teal)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M33 54c5-4 11-3 14 2M131 52c-5-4-11-3-14 2"
        stroke="var(--scene-teal)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="m28 35 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5ZM139 25l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5 1.5-4Z"
        fill="var(--scene-blue)"
      />
    </svg>
  )
}

export function HeroScene({ className = '' }) {
  return (
    <svg
      viewBox="0 0 600 560"
      className={className}
      fill="none"
      role="img"
      aria-label="Doodle illustration showing a client sending a vague request, BriefReady sorting it into confirmed, unclear and missing items, and a happy builder understanding what to ask."
    >
      <defs>
        <marker id="heroArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1 9 5 1 9" fill="none" stroke="var(--scene-blue)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      <circle cx="318" cy="292" r="238" fill="var(--scene-surface)" opacity="0.55" />
      <circle cx="318" cy="292" r="190" fill="none" stroke="var(--scene-line)" strokeWidth="1.5" strokeDasharray="4 9" />
      <path d="M54 188c18-9 28-9 43-2M522 430c17-2 28 1 39 9" stroke="var(--scene-muted-soft)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="m536 96 4 11 10 4-10 4-4 11-4-11-10-4 10-4 4-11Z" fill="var(--scene-gold)" />
      <path d="m182 394 3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Z" fill="var(--scene-blue)" />
      <circle cx="572" cy="234" r="4" fill="var(--scene-teal)" />
      <circle cx="44" cy="452" r="5" fill="var(--scene-gold)" />

      {/* Client speech bubble */}
      <g className="hero-float">
        <rect x="20" y="40" width="212" height="102" rx="20" fill="var(--scene-surface)" stroke="var(--scene-outline)" strokeWidth="2.6" />
        <path d="M79 141 88 160 104 141" fill="var(--scene-surface)" stroke="var(--scene-outline)" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M77 143h29" stroke="var(--scene-surface)" strokeWidth="3" />
        <text x="38" y="62" fill="var(--scene-muted)" fontSize="8.5" fontWeight="700" letterSpacing="1.4" className="font-sans">
          CLIENT REQUEST
        </text>
        <text x="38" y="86" fill="var(--scene-ink)" fontSize="16" fontWeight="700" className="font-sans">
          Build a modern
        </text>
        <text x="38" y="108" fill="var(--scene-ink)" fontSize="16" fontWeight="700" className="font-sans">
          website quickly.
        </text>
        <path d="M184 70c6-5 13-3 15 3M190 61v8M198 64l-6 8" stroke="var(--scene-unclear)" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* Dashed flow arrows */}
      <path
        d="M162 152c24 24 38 44 68 70"
        stroke="var(--scene-blue)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray="7 8"
        markerEnd="url(#heroArrow)"
        className="hero-dash"
      />
      <path
        d="M376 192c20-25 25-50 28-68"
        stroke="var(--scene-blue)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray="7 8"
        markerEnd="url(#heroArrow)"
        className="hero-dash"
      />

      {/* Client character */}
      <g>
        <path d="M63 354c2-31 19-47 40-47s38 16 40 47Z" fill="var(--scene-shirt)" stroke="var(--scene-outline)" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M88 313c9 8 21 8 30 0" stroke="var(--scene-outline)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="103" cy="272" r="30" fill="var(--scene-skin)" stroke="var(--scene-outline)" strokeWidth="2.6" />
        <path d="M74 266c3-29 52-32 59-3-12-9-22-9-30-4-9-7-19-5-29 7Z" fill="var(--scene-hair)" />
        <path d="M125 252c9 4 14 12 14 22" stroke="var(--scene-outline)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="93" cy="273" r="2.7" fill="var(--scene-feature)" />
        <circle cx="113" cy="273" r="2.7" fill="var(--scene-feature)" />
        <path d="M93 286c7 7 15 7 21 0" stroke="var(--scene-feature)" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M140 330c15-6 26-18 32-33" stroke="var(--scene-outline)" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="174" cy="292" r="8" fill="var(--scene-skin)" stroke="var(--scene-outline)" strokeWidth="2.4" />
      </g>

      {/* BriefReady filter card */}
      <g className="hero-pop">
        <rect x="240" y="164" width="136" height="238" rx="22" fill="var(--scene-shade)" opacity="0.75" />
        <rect x="232" y="156" width="136" height="238" rx="22" fill="var(--scene-surface)" stroke="var(--scene-outline)" strokeWidth="2.6" />
        <circle cx="258" cy="184" r="13" fill="var(--scene-logo)" />
        <path d="m251 184 5 5 10-10" stroke="var(--scene-check)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <text x="278" y="188" fill="var(--scene-ink)" fontSize="12.5" fontWeight="700" className="font-sans">
          BriefReady
        </text>
        <path d="M250 206h100" stroke="var(--scene-line)" strokeWidth="1.6" />

        <rect x="246" y="222" width="108" height="29" rx="9" fill="var(--scene-confirmed-bg)" />
        <circle cx="261" cy="236.5" r="4.5" fill="var(--scene-confirmed)" />
        <text x="273" y="240.5" fill="var(--scene-confirmed)" fontSize="10.5" fontWeight="700" className="font-sans">
          Confirmed
        </text>

        <rect x="246" y="260" width="108" height="29" rx="9" fill="var(--scene-unclear-bg)" />
        <circle cx="261" cy="274.5" r="4.5" fill="var(--scene-unclear)" />
        <text x="273" y="278.5" fill="var(--scene-unclear)" fontSize="10.5" fontWeight="700" className="font-sans">
          Unclear
        </text>

        <rect x="246" y="298" width="108" height="29" rx="9" fill="var(--scene-missing-bg)" />
        <circle cx="261" cy="312.5" r="4.5" fill="var(--scene-missing)" />
        <text x="273" y="316.5" fill="var(--scene-missing)" fontSize="10.5" fontWeight="700" className="font-sans">
          Missing
        </text>

        <rect x="246" y="344" width="58" height="5" rx="2.5" fill="var(--scene-skeleton)" />
        <rect x="246" y="357" width="86" height="5" rx="2.5" fill="var(--scene-skeleton)" />
        <rect x="246" y="370" width="68" height="5" rx="2.5" fill="var(--scene-skeleton)" />
      </g>

      {/* Right speech bubble */}
      <g className="hero-float-slow">
        <rect x="398" y="38" width="184" height="86" rx="20" fill="var(--scene-confirmed-bg)" stroke="var(--scene-confirmed)" strokeWidth="2.6" />
        <path d="M432 123 424 142 447 124" fill="var(--scene-confirmed-bg)" stroke="var(--scene-confirmed)" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M430 125h20" stroke="var(--scene-confirmed-bg)" strokeWidth="3" />
        <circle cx="563" cy="60" r="12" fill="var(--scene-confirmed)" />
        <path d="m557 60 4 4 8-8" stroke="var(--scene-check)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <text x="420" y="74" fill="var(--scene-confirmed)" fontSize="17" fontWeight="700" className="font-sans">
          Now I know
        </text>
        <text x="420" y="98" fill="var(--scene-confirmed)" fontSize="17" fontWeight="700" className="font-sans">
          what to ask!
        </text>
      </g>

      {/* Happy builder */}
      <g>
        <circle cx="514" cy="241" r="13" fill="var(--scene-hair)" />
        <path d="M466 360c3-32 20-49 42-49s39 17 42 49Z" fill="var(--scene-shirt2)" stroke="var(--scene-outline)" strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="507" cy="274" r="30" fill="var(--scene-skin)" stroke="var(--scene-outline)" strokeWidth="2.6" />
        <path d="M478 266c4-28 52-31 58-2-12-8-23-8-31-3-9-6-18-4-27 5Z" fill="var(--scene-hair)" />
        <path d="M488 269c4-5 9-5 13 0M512 269c4-5 9-5 13 0" stroke="var(--scene-feature)" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M493 287c8 9 20 9 28 0" stroke="var(--scene-feature)" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="482" cy="282" r="4.5" fill="var(--scene-blush)" opacity="0.65" />
        <circle cx="535" cy="282" r="4.5" fill="var(--scene-blush)" opacity="0.65" />
        <path d="M470 330c-12-5-21-15-24-30" stroke="var(--scene-outline)" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="444" cy="292" r="8" fill="var(--scene-skin)" stroke="var(--scene-outline)" strokeWidth="2.4" />
        <g className="hero-pop hero-pop-delay-1">
          <rect x="520" y="312" width="58" height="72" rx="9" fill="var(--scene-surface)" stroke="var(--scene-outline)" strokeWidth="2.4" />
          <rect x="539" y="306" width="20" height="11" rx="4" fill="var(--scene-gold)" stroke="var(--scene-outline)" strokeWidth="2.2" />
          <path d="m532 340 6 6 13-13M530 359h34M530 370h24" stroke="var(--scene-teal)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <path d="M551 338c14 1 25 8 31 20" stroke="var(--scene-outline)" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="585" cy="362" r="8" fill="var(--scene-skin)" stroke="var(--scene-outline)" strokeWidth="2.4" />
      </g>

      {/* Floating tiny status chips */}
      <g className="hero-pop hero-pop-delay-2">
        <rect x="144" y="430" width="144" height="42" rx="13" fill="var(--scene-surface)" stroke="var(--scene-outline)" strokeWidth="2.2" />
        <circle cx="164" cy="451" r="6" fill="var(--scene-confirmed-bg)" stroke="var(--scene-confirmed)" strokeWidth="2" />
        <path d="m161 451 2.4 2.4 4-4" stroke="var(--scene-confirmed)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <text x="178" y="455" fill="var(--scene-ink)" fontSize="10.5" fontWeight="700" className="font-sans">
          Quote verified
        </text>
      </g>
      <g className="hero-pop hero-pop-delay-1">
        <rect x="302" y="438" width="130" height="42" rx="13" fill="var(--scene-cream)" stroke="var(--scene-outline)" strokeWidth="2.2" />
        <circle cx="322" cy="459" r="6" fill="var(--scene-unclear-bg)" stroke="var(--scene-unclear)" strokeWidth="2" />
        <text x="321" y="463" textAnchor="middle" fill="var(--scene-unclear)" fontSize="10" fontWeight="800" className="font-sans">
          ?
        </text>
        <text x="337" y="463" fill="var(--scene-ink)" fontSize="10.5" fontWeight="700" className="font-sans">
          5 questions ready
        </text>
      </g>
    </svg>
  )
}
