// Professional, colored book/report styling for BriefReady Round 1.
// This file is inlined into main.typ at build time so all set/show rules
// apply to the whole document.

// --- Palette ----------------------------------------------------------------

#let navy       = rgb("#16324f")
#let blue       = rgb("#23648c")
#let teal       = rgb("#1f7a8c")
#let ink        = rgb("#1c2430")
#let muted      = rgb("#5b6776")
#let border     = rgb("#d6dee6")
#let soft-bg    = rgb("#f4f7fa")
#let paper      = rgb("#ffffff")

#let confirmed  = rgb("#2e7d54")
#let confirmed-bg = rgb("#eaf4ee")
#let unclear    = rgb("#b26a00")
#let unclear-bg = rgb("#fdf3e2")
#let missing    = rgb("#b23b3b")
#let missing-bg = rgb("#fbeceb")

#let sans  = "Noto Sans"
#let serif = "Noto Serif"

// Shared vertical rhythm: normal text and bullet/numbered lists use the
// exact same spacing between lines and between consecutive items.
#let text-spacing = 4.5pt

// Cover keeps its original sizes; body pages (Chapter 1 onward) use a
// compact book size so the whole document fits within 15 pages.
#let body-scale = 0.82
#let fs(size) = size * body-scale

#let current-chapter = state("chapter-title", "")
#let chapter-pages = state("chapter-pages", ())

#set document(
  title: "BriefReady - Round 2 Submission: The Build",
  author: "Team Activ8 (Pranav Mahendrapant Vasankar, Manasvi Prakash Waghmare)",
  keywords: ("BriefReady", "Round 2", "Team Activ8", "HackTheFuture", "We Code Coders Hackathon", "SRTTC, Kamshet"),
)

#set text(font: serif, size: 10.6pt, lang: "en", fill: ink)

#set par(justify: true, leading: 0.72em, first-line-indent: 0pt, spacing: text-spacing)

#set page(
  paper: "a4",
  margin: (x: 19mm, top: 19mm, bottom: 18mm),
  numbering: "i",
  footer-descent: 24%,
  header-ascent: 20%,
  header: context {
    let p = counter(page).get().first()
    let on-chapter-start = here().page() in chapter-pages.final()
    if p > 1 and not on-chapter-start {
      grid(
        columns: (1fr, auto),
        align: (left, right),
        text(font: sans, size: 8pt, fill: muted)[BriefReady · Round 2 Submission: The Build],
        text(font: sans, size: 8pt, fill: muted)[#current-chapter.get()],
      )
      v(3pt)
      line(length: 100%, stroke: 0.5pt + border)
    }
  },
  footer: context {
    let p = counter(page).get().first()
    if p > 1 {
      align(center, text(font: sans, size: 8.8pt, weight: "bold", fill: navy)[#p])
    }
  },
)

// --- Headings ---------------------------------------------------------------

#show heading.where(level: 1): it => {
  let n = counter(heading).at(it.location())
  let num = if it.numbering != none { numbering(it.numbering, ..n) } else { none }
  let is-main-chapter = it.numbering != none and n.first() <= 8
  chapter-pages.update(p => p + (it.location().page(),))
  current-chapter.update(it.body)
  if is-main-chapter {
    pagebreak(weak: true)
  } else {
    v(10pt)
  }
  if num != none {
    box(
      fill: navy, radius: 2pt, inset: (x: 7pt, y: 3pt),
      text(font: sans, size: fs(7.5pt), weight: "bold", fill: white, tracking: 1.2pt)[
        CHAPTER #n.first()
      ],
    )
    v(4pt)
  }
  text(font: sans, size: fs(15pt), weight: "bold", fill: navy)[#it.body]
  v(4pt)
  line(length: 100%, stroke: 1.4pt + blue)
  v(5pt)
}

#show heading.where(level: 2): it => {
  let nums = counter(heading).at(it.location())
  let num = if it.numbering != none { numbering(it.numbering, ..nums) } else { none }
  v(5pt)
  block(
    below: 5pt,
    inset: (bottom: 3.5pt),
    stroke: (bottom: 0.6pt + border),
  )[
    #grid(
      columns: (auto, 1fr),
      gutter: 6pt,
      align: (left + horizon, left + horizon),
      box(
        fill: rgb("#e8f1f7"), radius: 2pt, inset: (x: 4.5pt, y: 2pt),
        text(font: sans, size: fs(8.5pt), weight: "bold", fill: blue)[#num],
      ),
      text(font: sans, size: fs(11.2pt), weight: "bold", fill: navy)[#it.body],
    )
  ]
}

// --- Table of contents (on the cover page, chapter names only) --------------

#show outline.entry: it => {
  let hd = it.element
  let nums = counter(heading).at(hd.location())
  let prefix = if hd.numbering != none { numbering(hd.numbering, ..nums) } else { "" }
  let pg = counter(page).at(hd.location()).first()
  set par(justify: false, first-line-indent: 0pt)
  grid(
    columns: (24pt, auto, 1fr, auto),
    column-gutter: 5pt,
    align: (right + bottom, left + bottom, left + bottom, right + bottom),
    text(font: sans, size: 8.4pt, weight: "bold", fill: blue)[#prefix],
    text(font: sans, size: 8.6pt, weight: "bold", fill: navy)[#hd.body],
    text(fill: border)[#it.fill],
    text(font: sans, size: 8.4pt, weight: "bold", fill: navy)[#pg],
  )
  v(3.2pt)
}

#import "blocks.typ": *
#include "content.typ"
