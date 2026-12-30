// Visual building blocks for the professional, colored book edition.

#import "styles.typ": *

// --- Basic text helpers -----------------------------------------------------

#let para(body) = par(justify: true, first-line-indent: 0pt, spacing: text-spacing)[#body]

#let field-label(body) = {
  v(5pt)
  grid(
    columns: (auto, auto),
    column-gutter: 6pt,
    align: (left + horizon, left + horizon),
    box(width: 3pt, height: 10pt, fill: blue, radius: 1pt),
    text(font: sans, size: fs(9.6pt), weight: "bold", fill: navy)[#body],
  )
  v(3pt)
}

#let quote-bubble(body) = {
  v(1pt)
  block(
    width: 100%,
    fill: rgb("#eef4f8"),
    radius: 3pt,
    stroke: (left: 3pt + navy),
    inset: (x: 11pt, y: 8pt),
  )[
    #par(justify: false, first-line-indent: 0pt, spacing: 0pt)[
      #text(size: fs(10.2pt), style: "italic", fill: ink)[#body]
    ]
  ]
  v(5pt)
}

// --- Lists ------------------------------------------------------------------

#let bullets(items, color: blue, depth: 0) = {
  list(
    marker: text(fill: color)[•],
    indent: 12pt + depth * 14pt,
    body-indent: 11pt,
    spacing: text-spacing,
    ..items,
  )
}

#let enum-items(items, color: blue, start: 1, depth: 0) = {
  enum(
    start: start,
    numbering: n => text(font: sans, weight: "bold", fill: color)[#n.],
    indent: 12pt + depth * 14pt,
    body-indent: 13pt,
    spacing: text-spacing,
    ..items,
  )
}

// --- Cards ------------------------------------------------------------------

#let circle-badge(num, color) = block(
  width: 22pt, height: 22pt, radius: 11pt, fill: color, inset: 0pt,
)[
  #align(center + horizon, text(font: sans, size: fs(9pt), weight: "bold", fill: white)[#num])
]

#let num-card(num, color, title, body) = {
  block(
    breakable: false,
    width: 100%,
    fill: soft-bg,
    radius: 2.5pt,
    stroke: (left: 2.8pt + color),
    inset: (left: 11pt, right: 10pt, top: 4.5pt, bottom: 4.5pt),
  )[
    #grid(
      columns: (auto, 1fr),
      column-gutter: 9pt,
      align: (left + top, left + top),
      circle-badge(num, color),
      {
        text(font: sans, size: fs(10.2pt), weight: "bold", fill: navy)[#title]
        v(2.5pt)
        body
      },
    )
  ]
  v(2.5pt)
}

#let value-cards(pairs, color) = {
  let cells = ()
  for pair in pairs {
    cells.push(block(
      width: 100%,
      fill: soft-bg,
      radius: 2.5pt,
      stroke: (top: 2.6pt + color),
      inset: (x: 10pt, top: 7pt, bottom: 8pt),
      breakable: false,
    )[
      #text(font: sans, size: fs(9.6pt), weight: "bold", fill: color)[#pair.at(0)]
      #v(2pt)
      #par(justify: true, first-line-indent: 0pt, spacing: 2pt)[#pair.at(1)]
    ])
  }
  grid(columns: (1fr, 1fr), column-gutter: 8pt, row-gutter: 8pt, ..cells)
  v(8pt)
}

#let risk-cards(items) = {
  for it in items {
    block(
      width: 100%,
      fill: it.bg,
      radius: 2.5pt,
      stroke: (left: 2.8pt + it.color),
      inset: (x: 10pt, y: 7pt),
      breakable: false,
    )[
      #text(font: sans, size: fs(9.4pt), weight: "bold", fill: it.color)[#it.title]
      #h(4pt)
      #text(size: fs(9.8pt), fill: ink)[#it.text]
    ]
    v(5pt)
  }
  v(3pt)
}

#let group-panel(label, body, accent) = {
  block(
    width: 100%,
    fill: white,
    radius: 2.5pt,
    stroke: (
      left: 2.2pt + accent,
      top: 0.5pt + border,
      bottom: 0.5pt + border,
      right: 0.5pt + border,
    ),
    inset: (left: 10pt, right: 9pt, top: 7pt, bottom: 7pt),
  )[
    #text(font: sans, size: fs(9.2pt), weight: "bold", fill: accent)[#label]
    #v(3pt)
    #body
  ]
  v(5pt)
}

#let step-block(n, title, body) = {
  block(breakable: false, width: 100%)[
    #grid(
      columns: (auto, 1fr),
      column-gutter: 10pt,
      align: (left + top, left + top),
      circle-badge(n, blue),
      {
        text(font: sans, size: fs(10.4pt), weight: "bold", fill: navy)[#title]
        v(3pt)
        body
      },
    )
  ]
  v(3pt)
  line(length: 100%, stroke: 0.4pt + border)
  v(3pt)
}

// --- Colored output panels --------------------------------------------------

#let category-panel(label, color, bg, body) = {
  block(
    width: 100%,
    fill: bg,
    radius: 2.5pt,
    stroke: (left: 3pt + color),
    inset: (left: 11pt, right: 10pt, top: 5pt, bottom: 5pt),
  )[
    #text(font: sans, size: fs(9.4pt), weight: "bold", fill: color, tracking: 0.4pt)[#label]
    #v(2pt)
    #body
  ]
  v(3pt)
}

// --- Tables and team cards --------------------------------------------------

#let kv-table(pairs) = {
  let cells = ()
  for pair in pairs {
    cells.push(text(font: sans, size: fs(8.8pt), weight: "bold", fill: navy)[#pair.at(0)])
    cells.push(pair.at(1))
  }
  block(
    breakable: false,
    width: 100%,
    stroke: 0.5pt + border,
    radius: 2.5pt,
    clip: true,
  )[
    #table(
      columns: (46mm, 1fr),
      stroke: (x, y) => (
        bottom: 0.45pt + border,
        right: if x == 0 { 0.45pt + border } else { none },
      ),
      fill: (x, y) => if calc.odd(y) { rgb("#f7f9fb") } else { white },
      inset: (x: 8pt, y: 4.5pt),
      align: (left + top, left + top),
      ..cells,
    )
  ]
  v(5pt)
}

#let priority-list(items) = {
  for it in items {
    grid(
      columns: (18pt, 48pt, 1fr),
      column-gutter: 6pt,
      align: (right + top, left + top, left + top),
      text(font: sans, size: fs(9.4pt), weight: "bold", fill: navy)[#(it.at("num") + ".")],
      box(
        fill: it.at("bg"),
        radius: 8pt,
        inset: (x: 6pt, y: 2.5pt),
        text(font: sans, size: fs(7.3pt), weight: "bold", fill: it.at("color"))[#it.at("level")],
      ),
      par(justify: false, first-line-indent: 0pt, spacing: 0pt)[#it.at("text")],
    )
    v(2pt)
  }
  v(2pt)
}

#let team-card(title, pairs, color: navy) = {
  block(
    width: 100%,
    fill: soft-bg,
    radius: 3pt,
    stroke: (left: 2.8pt + color),
    inset: (x: 11pt, y: 8pt),
    breakable: false,
  )[
    #text(font: sans, size: fs(9.4pt), weight: "bold", fill: color)[#title]
    #v(5pt)
    #grid(
      columns: (36mm, 1fr),
      row-gutter: 4pt,
      column-gutter: 8pt,
      ..pairs.map(pair => (
        text(font: sans, size: fs(8.5pt), weight: "bold", fill: muted)[#pair.at(0)],
        par(justify: false, first-line-indent: 0pt, spacing: 0pt)[#pair.at(1)],
      )).flatten()
    )
  ]
  v(6pt)
}

#let participant-card(title, color, pairs) = {
  block(
    width: 100%,
    fill: white,
    stroke: 0.6pt + border,
    radius: 3pt,
    clip: true,
    breakable: false,
  )[
    #block(width: 100%, fill: color, inset: (x: 11pt, y: 7pt))[
      #text(font: sans, size: fs(9.6pt), weight: "bold", fill: white)[#title]
    ]
    #block(inset: (x: 11pt, top: 8pt, bottom: 9pt))[
      #for pair in pairs {
        text(font: sans, size: fs(7.4pt), weight: "bold", fill: muted, tracking: 0.5pt)[#upper(pair.at(0))]
        v(1.5pt)
        par(justify: false, first-line-indent: 0pt, spacing: 2pt)[#text(size: fs(9.4pt))[#pair.at(1)]]
        v(4pt)
      }
    ]
  ]
}

#let participant-grid(a, b) = {
  grid(columns: (1fr, 1fr), column-gutter: 9pt, a, b)
  v(8pt)
}

// --- Figure wrapper ---------------------------------------------------------

#let figure-block(num, caption, body) = {
  v(3pt)
  block(
    breakable: false,
    width: 100%,
    fill: white,
    stroke: 0.6pt + border,
    radius: 3pt,
    inset: 8pt,
  )[
    #body
  ]
  v(2pt)
  par(justify: false, first-line-indent: 0pt, spacing: 6pt)[
    #text(font: sans, size: fs(8pt), weight: "bold", fill: blue)[Figure #num]
    #h(4pt)
    #text(font: sans, size: fs(8pt), fill: muted)[#caption]
  ]
  v(4pt)
}

// --- Diagrams (native Typst shapes and text) --------------------------------

#let diagram-decisions() = {
  align(center)[
    #box(
      fill: navy, radius: 2.5pt, inset: (x: 10pt, y: 6pt),
      text(font: sans, size: fs(9pt), weight: "bold", fill: white)[“Build a modern website quickly.”],
    )
  ]
  v(7pt)
  align(center, text(font: sans, size: fs(7.6pt), weight: "bold", fill: muted, tracking: 0.7pt)[
    FIVE UNKNOWN DECISIONS
  ])
  v(6pt)
  let cards = (
    ("1", "Visual Style", "“modern”", blue),
    ("2", "Size", "Pages & modules?", teal),
    ("3", "Function", "Features & user actions?", navy),
    ("4", "Content Ownership", "Who supplies content?", blue),
    ("5", "Timeline", "“quickly”", teal),
  )
  grid(
    columns: (1fr, 1fr, 1fr, 1fr, 1fr),
    column-gutter: 5pt,
    ..cards.map(c => block(
      width: 100%, fill: soft-bg, radius: 2pt, clip: true, breakable: false,
    )[
      #block(width: 100%, fill: c.at(3), inset: (x: 4pt, y: 3pt))[
        #align(center, text(font: sans, size: fs(7.5pt), weight: "bold", fill: white)[#c.at(0)])
      ]
      #block(inset: (x: 4pt, y: 5pt))[
        #align(center)[
          #text(font: sans, size: fs(7.6pt), weight: "bold", fill: navy)[#c.at(1)]
          #v(2pt)
          #text(size: fs(7.4pt), fill: muted)[#c.at(2)]
        ]
      ]
    ])
  )
}

#let state-box(label, desc, color, bg) = block(
  width: 100%,
  fill: bg,
  radius: 2.5pt,
  stroke: (left: 3pt + color),
  inset: (x: 9pt, y: 7pt),
  breakable: false,
)[
  #grid(
    columns: (auto, 1fr),
    column-gutter: 6pt,
    align: (left + horizon, left + horizon),
    box(width: 7pt, height: 7pt, radius: 3.5pt, fill: color),
    text(font: sans, size: fs(8.6pt), weight: "bold", fill: color)[#label],
  )
  #v(2pt)
  #par(justify: false, first-line-indent: 0pt, spacing: 0pt)[#text(size: fs(8.8pt), fill: ink)[#desc]]
]

#let diagram-three-states() = {
  grid(
    columns: (42mm, 26pt, 1fr),
    align: (left + horizon, center + horizon, left + horizon),
    block(width: 100%, fill: navy, radius: 3pt, inset: (x: 10pt, y: 10pt))[
      #text(font: sans, size: fs(8pt), weight: "bold", fill: rgb("#9fc6e3"))[CLIENT REQUEST]
      #v(4pt)
      #text(size: fs(9pt), fill: white)[One pasted message from WhatsApp, Slack, Discord, or email.]
    ],
    text(font: sans, size: fs(16pt), weight: "bold", fill: blue)[→],
    grid(
      columns: (1fr,),
      row-gutter: 6pt,
      state-box("Confirmed:", "Clear facts, with an exact phrase quoted from the request.", confirmed, confirmed-bg),
      state-box("Unclear:", "Subjective or vague words, quoted and explained.", unclear, unclear-bg),
      state-box("Missing:", "Essential decisions not in the message — marked “To be confirmed.”", missing, missing-bg),
    ),
  )
}

#let workflow-box(n, title, desc, color) = block(
  width: 100%,
  fill: soft-bg,
  radius: 2.5pt,
  stroke: (top: 2.4pt + color),
  inset: (x: 7pt, y: 4pt),
  breakable: false,
)[
  #grid(
    columns: (auto, 1fr),
    column-gutter: 6pt,
    align: (left + top, left + top),
    circle-badge(n, color),
    {
      text(font: sans, size: fs(8.3pt), weight: "bold", fill: navy)[#title]
      v(2pt)
      text(size: fs(7.6pt), fill: muted)[#desc]
    },
  )
]

#let diagram-workflow() = {
  let arrow = align(center + horizon, text(font: sans, size: fs(14pt), weight: "bold", fill: blue)[→])
  grid(
    columns: (1fr, 14pt, 1fr, 14pt, 1fr),
    row-gutter: 4pt,
    column-gutter: 0pt,
    workflow-box("1", "Paste the Project Request", "Analyze Request · Load Sample Request", blue),
    arrow,
    workflow-box("2", "View Original Request Side by Side", "Two-panel workspace · phrase highlight", teal),
    arrow,
    workflow-box("3", "Review Extracted Items and Labels", "Confirmed · Unclear · Missing", blue),
    workflow-box("4", "Inspect Draft Brief and Deliverables Checklist", "Draft brief · Checklist · “To be confirmed”", teal),
    arrow,
    workflow-box("5", "Review Prioritized Client Questions", "4 to 7 questions · ranked by impact", blue),
    arrow,
    workflow-box("6", "Edit Inline and Copy", "Edit inline · Copy Brief · Checklist · Questions", teal),
  )
}

#let stack-layer(name, color, bg, height, content) = {
  block(
    width: 100%,
    stroke: 0.5pt + border,
    radius: 2.5pt,
    clip: true,
    breakable: false,
  )[
    #grid(
      columns: (30mm, 1fr),
      column-gutter: 0pt,
      block(width: 100%, height: height, fill: color, inset: (x: 8pt, y: 6pt))[
        #align(left + horizon, text(font: sans, size: fs(8.2pt), weight: "bold", fill: white)[#name])
      ],
      block(width: 100%, height: height, fill: bg, inset: (x: 10pt, y: 6pt))[
        #align(left + horizon, par(justify: false, leading: 0.55em, spacing: 0pt, first-line-indent: 0pt)[
          #text(font: sans, size: fs(8.1pt), fill: ink)[#content]
        ])
      ],
    )
  ]
  v(4pt)
}

#let diagram-stack() = {
  stack-layer(
    "Frontend", blue, rgb("#eef4f8"), 14mm,
    [*React* (JavaScript) with *Vite* · *Tailwind CSS* for responsive side-by-side panels and status badges \
    *State Management:* React Hooks (useState and useReducer) · *API Communication:* Fetch API or Axios],
  )
  stack-layer(
    "Backend & API", navy, rgb("#eef2f6"), 13mm,
    [*Python 3.12* · *Django 5* · *Django REST Framework (DRF)* · *django-cors-headers* \
    Receives the pasted text as JSON, validates and cleans the input, runs the analysis pipeline, returns strict JSON.],
  )
  stack-layer(
    "Analysis Engine", teal, rgb("#edf6f7"), 18mm,
    [*Deterministic Rule-Based Pre-Check* — Python regular expressions (re) and a fixed word list · standard scoping checklist \
    *Cloud LLM API Extraction* — strict JSON prompt · exact quote for every Confirmed and Unclear item · “To be confirmed” for unsupported fields \
    *Schema Validation & Retry* · *Quote Verification* against the original request],
  )
  stack-layer(
    "Hosting", rgb("#3d5a73"), rgb("#f2f4f6"), 12mm,
    [*Frontend Hosting:* Vercel or Netlify (static React build) · *Backend Hosting:* Render or Railway (Django with Gunicorn) \
    *Database:* not required for stateless text review · *Integrations:* none required],
  )
}

#let pipe-box(title, color, bg, bullets) = block(
  width: 100%,
  fill: bg,
  radius: 2.5pt,
  stroke: (top: 2.8pt + color),
  inset: (x: 9pt, y: 6pt),
  breakable: false,
)[
  #text(font: sans, size: fs(8.6pt), weight: "bold", fill: color)[#title]
  #v(3pt)
  #bullets
]

#let diagram-pipeline() = {
  let down-arrow = align(center, text(font: sans, size: fs(12pt), weight: "bold", fill: blue)[↓])
  // Input banner
  block(width: 100%, fill: navy, radius: 2.5pt, inset: (x: 10pt, y: 5pt))[
    #grid(
      columns: (auto, 1fr),
      column-gutter: 9pt,
      align: (left + horizon, left + horizon),
      text(font: sans, size: fs(7.8pt), weight: "bold", fill: rgb("#9fc6e3"), tracking: 0.8pt)[PASTED CLIENT REQUEST],
      text(size: fs(8.6pt), fill: white)[Validated and cleaned by Django before analysis],
    )
  ]
  v(2pt)
  down-arrow
  v(2pt)
  // Two parallel engine parts
  grid(
    columns: (1fr, 1fr),
    column-gutter: 8pt,
    pipe-box(
      "1 · Deterministic Rule-Based Pre-Check (Python)",
      blue,
      rgb("#eef4f8"),
      [
        #text(size: fs(8.3pt))[
          • Regular expressions (re) and a fixed word list scan the pasted text for vague terms (“modern”, “ASAP”, “quickly”, “simple”, “clean”). \
          • Standard project-scoping list finds missing categories (pages, features, content owner, deadline, budget, definition of done).
        ]
      ],
    ),
    pipe-box(
      "2 · Cloud LLM API Extraction (Django Backend)",
      teal,
      rgb("#edf6f7"),
      [
        #text(size: fs(8.3pt))[
          • Strict prompt: facts written in the text only, valid JSON only, an exact quote for every Confirmed and Unclear item, “To be confirmed” for unsupported fields. \
          • Schema validation and retry; falls back to the deterministic Python rule engine if output is empty or invalid.
        ]
      ],
    ),
  )
  v(2pt)
  down-arrow
  v(2pt)
  // Verification strip
  block(
    width: 100%, fill: confirmed-bg, radius: 2.5pt,
    stroke: (left: 3pt + confirmed), inset: (x: 10pt, y: 5pt),
  )[
    #text(font: sans, size: fs(8.6pt), weight: "bold", fill: confirmed)[QUOTE VERIFICATION] \
    #v(2pt)
    #text(size: fs(8.4pt))[Python checks that every quoted phrase exists as an exact substring in the original request. If a quote does not match, it is flagged or removed instead of showing a guessed fact.]
  ]
  v(2pt)
  down-arrow
  v(2pt)
  // Output strip
  block(
    width: 100%, fill: soft-bg, radius: 2.5pt,
    stroke: (left: 3pt + blue), inset: (x: 10pt, y: 5pt),
  )[
    #text(font: sans, size: fs(8.6pt), weight: "bold", fill: blue)[BRIEFREADY OUTPUT] \
    #v(2pt)
    #text(size: fs(8.4pt))[Draft brief · Deliverables checklist · Prioritized client questions — built only from confirmed details; unresolved fields read “To be confirmed.”]
  ]
}

#let phase-card(tag, title, color, items) = block(
  width: 100%,
  fill: white,
  stroke: 0.6pt + border,
  radius: 3pt,
  clip: true,
  breakable: false,
)[
  #block(width: 100%, fill: color, inset: (x: 9pt, y: 7pt))[
    #text(font: sans, size: fs(7.2pt), weight: "bold", fill: rgb("#dbe9f2"), tracking: 1pt)[#tag]
    #v(2pt)
    #text(font: sans, size: fs(8.8pt), weight: "bold", fill: white)[#title]
  ]
  #block(inset: (x: 9pt, y: 8pt))[
    #for it in items {
      grid(
        columns: (7pt, 1fr),
        column-gutter: 5pt,
        align: (left + top, left + top),
        box(width: 4pt, height: 4pt, radius: 2pt, fill: color, baseline: 2pt),
        text(size: fs(8.2pt), fill: ink)[#it],
      )
      v(4pt)
    }
  ]
]

#let diagram-roadmap() = {
  let arrow = align(center + horizon, text(font: sans, size: fs(13pt), weight: "bold", fill: blue)[→])
  grid(
    columns: (1fr, 13pt, 1fr, 13pt, 1fr),
    align: (top, horizon, top, horizon, top),
    phase-card("ROUND 1", "Round 1: The Plan (Current Stage)", navy, (
      "Study the problem statement and regulations in full",
      "Design the 6-step workflow and interface concept",
      "Select the tech stack and assign team responsibilities",
    )),
    arrow,
    phase-card("ROUND 2", "Round 2: The Build (MVP Stage)", blue, (
      "Build the working end-to-end MVP in the build window",
      "Test quote accuracy and run usability testing with 3 to 5 peers",
      "Identify and declare three major improvements for Round 3",
    )),
    arrow,
    phase-card("ROUND 3", "Round 3: The Finish (Final Product Stage)", teal, (
      "Implement and verify all three declared improvements",
      "Harden reliability and verify open demo access",
      "Finalize documentation, privacy notes and repository",
    )),
  )
}

// --- Front matter -----------------------------------------------------------

#let cover(title-line, metadata) = {
  block(width: 100%, height: 68mm, fill: navy, radius: 3pt, inset: 0pt)[
    #place(top + left, dx: 16pt, dy: 13pt)[
      #text(font: sans, size: 7.4pt, weight: "bold", fill: rgb("#9fc6e3"), tracking: 1.6pt)[
        HACKTHEFUTURE HACKATHON · WE CODE CODERS
      ]
      #v(10pt)
      #text(font: sans, size: 31pt, weight: "bold", fill: white)[BriefReady]
      #v(4pt)
      #line(length: 28mm, stroke: 2.2pt + rgb("#4fb3bf"))
      #v(7pt)
      #text(font: sans, size: 11pt, fill: rgb("#dce9f2"))[
        Project Brief Review & Clarification Platform
      ]
    ]
    #place(bottom + left, dx: 16pt, dy: -12pt)[
      #grid(
        columns: (auto, auto, auto),
        column-gutter: 8pt,
        text(font: sans, size: 7.2pt, weight: "bold", fill: rgb("#a9e2c4"))[● Confirmed],
        text(font: sans, size: 7.2pt, weight: "bold", fill: rgb("#f3cf8f"))[● Unclear],
        text(font: sans, size: 7.2pt, weight: "bold", fill: rgb("#f0a9a9"))[● Missing],
      )
    ]
  ]
  v(11pt)
  text(font: sans, size: 8.4pt, weight: "bold", fill: navy, tracking: 0.5pt)[#title-line]
  v(7pt)
  // Metadata table
  let rows = ()
  for pair in metadata {
    rows.push((
      text(font: sans, size: 7.9pt, weight: "bold", fill: muted)[#pair.at(0)],
      text(size: 9.6pt, fill: ink)[#pair.at(1)],
    ))
  }
  table(
    columns: (35mm, 1fr),
    stroke: (x, y) => (bottom: 0.5pt + border),
    inset: (x: 2pt, y: 6pt),
    align: (left + top, left + top),
    ..rows.flatten(),
  )
  v(10pt)
  line(length: 100%, stroke: 0.6pt + border)
  v(6pt)
  grid(
    columns: (1fr, auto),
    align: (left, right),
    {
      text(font: sans, size: 8.8pt, weight: "bold", fill: navy)[Pranav Mahendrapant Vasankar]
      h(6pt)
      text(font: sans, size: 8.8pt, fill: muted)[·]
      h(6pt)
      text(font: sans, size: 8.8pt, weight: "bold", fill: navy)[Manasvi Prakash Waghmare]
    },
    text(font: sans, size: 8.2pt, fill: muted)[SRTTC, Kamshet],
  )
  // Contents merged onto the cover page: chapter names only.
  v(1fr)
  text(font: sans, size: 12.5pt, weight: "bold", fill: navy)[Contents]
  v(2pt)
  line(length: 28mm, stroke: 2pt + blue)
  v(6pt)
  outline(title: none, depth: 1)
  pagebreak()
}

// --- Composite cards --------------------------------------------------------

#let user-card(num, title, color, rows) = {
  block(
    width: 100%,
    fill: soft-bg,
    radius: 3pt,
    stroke: (left: 2.8pt + color),
    inset: (left: 11pt, right: 10pt, top: 9pt, bottom: 8pt),
    breakable: false,
  )[
    #grid(
      columns: (auto, 1fr),
      column-gutter: 9pt,
      align: (left + horizon, left + horizon),
      circle-badge(num, color),
      text(font: sans, size: fs(10.4pt), weight: "bold", fill: navy)[#title],
    )
    #v(6pt)
    #for row in rows {
      grid(
        columns: (32mm, 1fr),
        column-gutter: 8pt,
        align: (left + top, left + top),
        text(font: sans, size: fs(8.2pt), weight: "bold", fill: color)[#row.at(0)],
        par(justify: false, first-line-indent: 0pt, spacing: 0pt)[#row.at(1)],
      )
      v(4pt)
    }
  ]
  v(7pt)
}

#let round-card(tag, title, color, objectives, deliverables) = {
  block(
    width: 100%,
    fill: white,
    stroke: 0.6pt + border,
    radius: 3pt,
    clip: true,
    breakable: false,
  )[
    #block(width: 100%, fill: color, inset: (x: 11pt, y: 7pt))[
      #text(font: sans, size: fs(7.4pt), weight: "bold", fill: rgb("#dbe9f2"), tracking: 1pt)[#tag]
      #h(6pt)
      #text(font: sans, size: fs(8.8pt), weight: "bold", fill: white)[#title]
    ]
    #block(inset: (x: 11pt, y: 9pt))[
      #text(font: sans, size: fs(8.6pt), weight: "bold", fill: color)[Objectives]
      #v(3pt)
      #bullets(objectives, color: color)
      #v(4pt)
      #text(font: sans, size: fs(8.6pt), weight: "bold", fill: color)[Deliverables]
      #v(3pt)
      #bullets(deliverables, color: color)
    ]
  ]
  v(9pt)
}

// --- Round 2 Architecture & Pipeline Diagrams -------------------------------

#let comparison-table(headers, rows) = {
  let hdr = headers.map(h => text(font: sans, size: fs(8.2pt), weight: "bold", fill: white)[#h])
  let body-cells = ()
  for (idx, row) in rows.enumerate() {
    let bg = if calc.rem(idx, 2) == 0 { white } else { soft-bg }
    body-cells.push(table.cell(fill: bg)[#text(font: sans, size: fs(8.4pt), weight: "bold", fill: navy)[#row.at(0)]])
    body-cells.push(table.cell(fill: bg)[#text(size: fs(8.4pt), fill: muted)[#row.at(1)]])
    body-cells.push(table.cell(fill: bg)[#text(size: fs(8.4pt), fill: ink)[#row.at(2)]])
    body-cells.push(table.cell(fill: bg)[#text(size: fs(8.4pt), fill: ink)[#row.at(3)]])
  }
  table(
    columns: (24mm, 1fr, 1.15fr, 1.15fr),
    stroke: 0.5pt + border,
    inset: (x: 6pt, y: 5pt),
    align: (left + top, left + top, left + top, left + top),
    table.header(
      ..hdr.map(c => table.cell(fill: navy)[#c])
    ),
    ..body-cells,
  )
  v(6pt)
}

#let arch-box(title, badge, color, bg, items) = block(
  width: 100%,
  fill: bg,
  stroke: (top: 2.5pt + color, left: 0.6pt + border, right: 0.6pt + border, bottom: 0.6pt + border),
  radius: 3pt,
  inset: (x: 8pt, y: 7pt),
  breakable: false,
)[
  #grid(
    columns: (1fr, auto),
    align: (left + horizon, right + horizon),
    text(font: sans, size: fs(8.6pt), weight: "bold", fill: color)[#title],
    box(fill: color, radius: 2pt, inset: (x: 4pt, y: 1.5pt))[
      #text(font: sans, size: fs(6.5pt), weight: "bold", fill: white)[#badge]
    ],
  )
  #v(3pt)
  #for item in items [
    #text(size: fs(7.8pt), fill: ink)[• #item] \
  ]
]

#let diagram-r2-architecture() = {
  block(width: 100%, inset: (y: 2pt), breakable: false)[
    #arch-box("CLIENT & PRESENTATION LAYER", "VERCEL FRONTEND", blue, rgb("#eef5fa"), (
      "React 18 + Vite 6 + Tailwind CSS 4 + Phosphor Icons (briefready-frontend-sooty.vercel.app)",
      "Zero-login StartPage, Interactive Demo, ReviewPage (side-by-side workspace), ClientReviewPage (/review/<token>)",
      "Client-side multi-format export: PDF (jsPDF with BriefReady branding), DOCX (docx), Markdown, Plain Text",
    ))
    #align(center, text(font: sans, size: fs(8pt), weight: "bold", fill: muted)[▼  HTTPS REST API (JSON + Optional Bearer Token)  ▼])
    #arch-box("API GATEWAY & APPLICATION LAYER", "VERCEL DJANGO WSGI", navy, soft-bg, (
      "Django 5.2.20 REST endpoints: /api/analyze/, /api/review-sessions/<uuid>/, /api/client-reviews/, /api/auth/*",
      "Strict fail-fast env config, 7,000-char request guard, structured logging (sensitive tokens & raw text redacted)",
    ))
    #align(center, text(font: sans, size: fs(8pt), weight: "bold", fill: muted)[▼  Async Task Enqueue (202 task_id)  ·  Session & Auth Lookups  ▼])
    #grid(
      columns: (1fr, 1fr, 1fr),
      column-gutter: 6pt,
      arch-box("ASYNC AI WORKER", "CELERY + NIM", teal, rgb("#eaf6f8"), (
        "Celery 5.6.3 (Vercel Queues / Redis)",
        "NVIDIA NIM: nemotron-3.5-super-vl-120b",
        "Strict JSON + exact-quote validation",
      )),
      arch-box("DATA & SESSIONS", "REDIS + NEON", confirmed, confirmed-bg, (
        "Upstash Redis (rediss://, 24h TTL)",
        "Neon PostgreSQL (pooled TLS)",
        "SavedRequest, SavedAnalysis, ReviewLink",
      )),
      arch-box("OPTIONAL AUTH & OTP", "GMAIL SMTP", unclear, unclear-bg, (
        "6-digit OTP (keyed-hash, 10m TTL)",
        "5 max attempts, 60s resend cooldown",
        "Signup activation + welcome email",
      )),
    )
  ]
}

#let diagram-r2-pipeline() = {
  block(width: 100%, inset: (y: 2pt), breakable: false)[
    #grid(
      columns: (1fr, auto, 1fr, auto, 1fr, auto, 1fr),
      column-gutter: 3pt,
      align: (center + horizon, center + horizon, center + horizon, center + horizon, center + horizon, center + horizon, center + horizon),
      pipe-box("1. Enqueue", blue, rgb("#eef5fa"))[
        `POST /api/analyze/` \
        7k char limit check \
        Returns `202 task_id`
      ],
      text(font: sans, size: fs(10pt), weight: "bold", fill: blue)[→],
      pipe-box("2. NIM Call", teal, rgb("#eaf6f8"))[
        Celery worker runs \
        Nemotron 3.5 Super \
        Context-only prompt
      ],
      text(font: sans, size: fs(10pt), weight: "bold", fill: teal)[→],
      pipe-box("3. Verify Quotes", confirmed, confirmed-bg)[
        `_find_exact_quote()` \
        Drops ungrounded items \
        Normalizes TBC fields
      ],
      text(font: sans, size: fs(10pt), weight: "bold", fill: confirmed)[→],
      pipe-box("4. Poll & Review", navy, soft-bg)[
        `GET /api/analyze/<id>/` \
        Side-by-side workspace \
        Edit, export, share link
      ],
    )
  ]
}
