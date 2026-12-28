#!/usr/bin/env python3
"""Build the professional, coloured book edition of the BriefReady Round 1 PDF.

Reads `BriefReady Round 1 PDF.txt` and includes only the content after the
marker line "content to add in the final pdf:" (line 192 onward).
All wording is preserved verbatim; plain-text structure is converted to
standard Typst headings, paragraphs, lists, coloured cards and diagrams.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SOURCE = ROOT / "BriefReady Round 1 PDF.txt"
PDF = ROOT / "BriefReady_Round_1_Plan_Standard.pdf"
CONTENT_TYP = HERE / "content.typ"
MAIN_TYP = HERE / "main.typ"

MARKER = "content to add in the final pdf:"

SPECIAL_LABELS = {
    "Input Pasted by User:",
    "BriefReady Output:",
    "Generated Draft Brief (Snippet):",
    "Generated Client Questions (Snippet):",
    "Team Information:",
    "Participant 1:",
    "Participant 2:",
}
STEP_RE = re.compile(r"^Step \d+: .+$")
LIST_RE = re.compile(r"^(\s*)([-*]|\d+\.)\s+(.*)$")

CAT_COLORS = {
    "Confirmed": ("confirmed", "confirmed-bg"),
    "Unclear": ("unclear", "unclear-bg"),
    "Missing": ("missing", "missing-bg"),
}
PRIORITY_STYLES = {
    "High": ("missing", "missing-bg"),
    "Medium": ("unclear", "unclear-bg"),
    "Low": ("confirmed", "confirmed-bg"),
}


# ---------------------------------------------------------------------------
# Escaping helpers
# ---------------------------------------------------------------------------

def smart_quotes(text: str) -> str:
    return re.sub(r'"([^"]*)"', lambda m: "\u201c" + m.group(1) + "\u201d", text)


def esc(text: str) -> str:
    """Escape text for Typst markup content blocks."""
    text = smart_quotes(text)
    text = text.replace("\\", "\\\\")
    for ch in ["#", "*", "_", "<", ">", "@", "$", "[", "]"]:
        text = text.replace(ch, "\\" + ch)
    return text


def q(text: str) -> str:
    """Render text as a Typst string literal (smart quotes for display)."""
    text = smart_quotes(text)
    text = text.replace("\\", "\\\\").replace('"', '\\"')
    return '"' + text + '"'


# ---------------------------------------------------------------------------
# Parsing
# ---------------------------------------------------------------------------

def parse_list(raw_lines: list[str], i: int) -> tuple[dict, int]:
    first = LIST_RE.match(raw_lines[i])
    assert first is not None
    base = len(first.group(1).expandtabs(4))
    ordered = first.group(2)[0].isdigit()
    start = int(first.group(2)[:-1]) if ordered else 1
    items: list[dict] = []
    n = len(raw_lines)

    while i < n:
        line = raw_lines[i]
        m = LIST_RE.match(line)
        if not m:
            break
        indent = len(m.group(1).expandtabs(4))
        kind = m.group(2)
        if indent != base or kind[0].isdigit() != ordered:
            break

        item = {"text": m.group(3).strip(), "blocks": []}
        i += 1

        # Gather continuation lines / nested lists belonging to this item.
        while i < n:
            l = raw_lines[i]
            if not l.strip():
                j = i
                while j < n and not raw_lines[j].strip():
                    j += 1
                if j >= n:
                    i = j
                    break
                nxt = raw_lines[j]
                mn = LIST_RE.match(nxt)
                if mn:
                    ind = len(mn.group(1).expandtabs(4))
                    same = mn.group(2)[0].isdigit() == ordered
                    if ind == base and same:
                        i = j
                        break
                    if ind > base:
                        i = j
                        continue
                    i = j
                    break
                ind = len(nxt) - len(nxt.lstrip())
                if ind > base:
                    i = j
                    continue
                i = j
                break

            l_indent = len(l) - len(l.lstrip())
            l_exp = len(l[:l_indent].expandtabs(4))
            if l_exp <= base:
                break

            if LIST_RE.match(l):
                nested, i = parse_list(raw_lines, i)
                item["blocks"].append(nested)
            else:
                buf: list[str] = []
                while i < n and raw_lines[i].strip():
                    cur = raw_lines[i]
                    if LIST_RE.match(cur):
                        break
                    c_ind = len(cur) - len(cur.lstrip())
                    if c_ind <= base:
                        break
                    buf.append(cur.strip())
                    i += 1
                if buf:
                    item["blocks"].append({"type": "para", "text": " ".join(buf)})

        items.append(item)

    return {"type": "list", "ordered": ordered, "start": start, "items": items}, i


def parse_blocks(raw_lines: list[str]) -> list[dict]:
    blocks: list[dict] = []
    i = 0
    n = len(raw_lines)
    while i < n:
        line = raw_lines[i]
        stripped = line.strip()
        if not stripped or re.fullmatch(r"=+", stripped) or re.fullmatch(r"-{3,}", stripped):
            i += 1
            continue

        if LIST_RE.match(line):
            blk, i = parse_list(raw_lines, i)
            blocks.append(blk)
            continue

        if STEP_RE.match(stripped) or stripped in SPECIAL_LABELS:
            blocks.append({"type": "label", "text": stripped})
            i += 1
            continue

        buf: list[str] = []
        while i < n and raw_lines[i].strip():
            s = raw_lines[i].strip()
            if LIST_RE.match(raw_lines[i]) or STEP_RE.match(s) or s in SPECIAL_LABELS:
                break
            if re.fullmatch(r"=+|-{3,}", s):
                break
            buf.append(s)
            i += 1
        text = " ".join(buf)
        if text.startswith('"') and text.endswith('"') and text.count('"') == 2:
            blocks.append({"type": "quote", "text": text})
        else:
            blocks.append({"type": "para", "text": text})
    return blocks


def parse_document(lines: list[str]) -> list[dict]:
    chapters: list[dict] = []
    cur_ch: dict | None = None
    cur_sec: dict | None = None
    buf: list[str] = []

    def flush() -> None:
        nonlocal buf
        if cur_ch is None:
            buf = []
            return
        target = cur_sec["raw"] if cur_sec is not None else cur_ch["raw"]
        target.extend(buf)
        buf = []

    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        nxt = lines[i + 1] if i + 1 < n else ""
        if line.strip() and re.fullmatch(r"=+", nxt.strip()):
            flush()
            title = line.strip()
            m = re.match(r"^(\d+)\.\s+(.+)$", title)
            cur_ch = {
                "num": m.group(1) if m else None,
                "title": m.group(2) if m else title,
                "raw": [],
                "sections": [],
            }
            chapters.append(cur_ch)
            cur_sec = None
            i += 2
            continue
        if line.strip() and re.fullmatch(r"-{3,}", nxt.strip()):
            flush()
            if cur_ch is None:
                cur_ch = {"num": None, "title": "", "raw": [], "sections": []}
                chapters.append(cur_ch)
            title = line.strip()
            m = re.match(r"^(\d+\.\d+)\s+(.+)$", title)
            cur_sec = {
                "num": m.group(1) if m else None,
                "title": m.group(2) if m else title,
                "raw": [],
            }
            cur_ch["sections"].append(cur_sec)
            i += 2
            continue
        buf.append(line)
        i += 1
    flush()

    for ch in chapters:
        ch["blocks"] = parse_blocks(ch.pop("raw"))
        for sec in ch["sections"]:
            sec["blocks"] = parse_blocks(sec.pop("raw"))
    return chapters


# ---------------------------------------------------------------------------
# Typst rendering helpers
# ---------------------------------------------------------------------------

def ch_heading(ch: dict) -> str:
    if ch["num"]:
        return f'#heading(level: 1, numbering: "1.")[{esc(ch["title"])}]'
    return f'#heading(level: 1, numbering: none)[{esc(ch["title"])}]'


def sec_heading(sec: dict) -> str:
    if sec["num"]:
        return f'#heading(level: 2, numbering: "1.1")[{esc(sec["title"])}]'
    return f'#heading(level: 2, numbering: none)[{esc(sec["title"])}]'


def render_para(text: str) -> str:
    return f"#para[{esc(text)}]"


def render_quote(text: str) -> str:
    return f"#quote-bubble[{esc(text)}]"


def render_label(text: str) -> str:
    return f"#field-label[{esc(text)}]"


def figure_block(num: int, caption: str, call: str) -> str:
    return f"#figure-block({num}, {q(caption)})[\n  #{call}\n]"


def wrap_card(num: str, color: str, title: str, body_lines: list[str]) -> str:
    body = "\n".join(body_lines)
    return f'#num-card({q(num)}, {color}, {q(title)})[\n{body}\n]'


def category_key(label: str) -> str | None:
    key = label.strip().rstrip(":").strip()
    for k in CAT_COLORS:
        if key.startswith(k):
            return k
    return None


def render_blocks(blocks: list[dict], depth: int = 0, list_color: str = "blue") -> list[str]:
    out: list[str] = []
    for b in blocks:
        out += render_block(b, depth=depth, list_color=list_color)
    return out


def render_list_generic(b: dict, depth: int = 0, color: str = "blue") -> list[str]:
    items = b["items"]
    simple = all(not it["blocks"] for it in items)
    if simple:
        contents = ", ".join(f"[{esc(it['text'])}]" for it in items)
        arr = f"({contents},)"
        if b["ordered"]:
            return [f"#enum-items({arr}, depth: {depth}, start: {b['start']}, color: {color})"]
        return [f"#bullets({arr}, depth: {depth}, color: {color})"]

    rendered: list[str] = []
    for it in items:
        lines = [
            f'#text(font: sans, size: fs(9.8pt), weight: "bold", fill: navy)[{esc(it["text"])}]'
        ]
        if it["blocks"]:
            lines.append("#v(2pt)")
            lines += render_blocks(it["blocks"])
        rendered.append("[\n" + "\n".join(lines) + "\n]")
    arr = "(" + ",\n".join(rendered) + ",)"
    if b["ordered"]:
        return [f"#enum-items({arr}, depth: {depth}, start: {b['start']}, color: {color})"]
    return [f"#bullets({arr}, depth: {depth}, color: {color})"]


def is_category_label_list(b: dict) -> bool:
    return (
        b["type"] == "list"
        and not b["ordered"]
        and len(b["items"]) >= 1
        and all(re.fullmatch(r"(Confirmed|Unclear|Missing):", it["text"]) for it in b["items"])
    )


def render_category_label_list(b: dict) -> list[str]:
    out: list[str] = []
    for it in b["items"]:
        label = it["text"]
        key = category_key(label)
        color, bg = CAT_COLORS[key]  # type: ignore[index]
        inner: list[str] = []
        for cb in it["blocks"]:
            if cb["type"] == "list":
                inner += render_list_generic(cb, depth=0, color=color)
            else:
                inner += render_block(cb)
        out.append(
            f"#category-panel({q(label)}, {color}, {bg})[\n" + "\n".join(inner) + "\n]"
        )
    return out


def render_block(b: dict, depth: int = 0, list_color: str = "blue") -> list[str]:
    t = b["type"]
    if t == "para":
        return [render_para(b["text"])]
    if t == "quote":
        return [render_quote(b["text"])]
    if t == "label":
        return [render_label(b["text"])]
    if t == "list":
        if is_category_label_list(b):
            return render_category_label_list(b)
        return render_list_generic(b, depth=depth, color=list_color)
    raise ValueError(f"Unknown block type: {t}")


def render_kv_table(items: list[dict]) -> list[str]:
    rows: list[str] = []
    for it in items:
        text = it["text"]
        if ": " in text:
            key, val = text.split(": ", 1)
        elif text.endswith(":"):
            key, val = text[:-1], ""
        else:
            key, val = text, ""
        rows.append(f"  ({q(key + ':')}, {q(val)})")
    return ["#kv-table((\n" + ",\n".join(rows) + ",\n))"]


def render_key_bullets(items: list[dict]) -> list[str]:
    cells: list[str] = []
    for it in items:
        text = it["text"]
        if ": " in text:
            key, rest = text.split(": ", 1)
            cells.append(
                f'[#text(font: sans, size: fs(9.2pt), weight: "bold", fill: navy)[{esc(key)}:] '
                f"#text(size: fs(9.8pt))[{esc(rest)}]]"
            )
        else:
            cells.append(f"[{esc(text)}]")
    return [f"#bullets(({', '.join(cells)},))"]


def render_priority_list(items: list[dict]) -> list[str]:
    entries: list[str] = []
    for idx, it in enumerate(items, 1):
        text = it["text"]
        m = re.match(r"^\[(High|Medium|Low)\]\s+(.*)$", text)
        if m:
            level, rest = m.group(1), m.group(2)
        else:
            level, rest = "Medium", text
        color, bg = PRIORITY_STYLES[level]
        entries.append(
            f'  (num: {q(str(idx))}, level: {q(level)}, color: {color}, '
            f"bg: {bg}, text: {q(rest)}),"
        )
    return ["#priority-list((\n" + "\n".join(entries) + "\n))"]


def render_risk_cards(items: list[dict]) -> list[str]:
    styles = [("unclear", "unclear-bg"), ("missing", "missing-bg"), ("blue", "soft-bg")]
    entries: list[str] = []
    for idx, it in enumerate(items):
        text = it["text"]
        if ": " in text:
            title, rest = text.split(": ", 1)
        else:
            title, rest = text, ""
        color, bg = styles[idx % len(styles)]
        entries.append(
            f"  (title: {q(title + ':')}, text: {q(rest)}, color: {color}, bg: {bg}),"
        )
    return ["#risk-cards((\n" + "\n".join(entries) + "\n))"]


def render_special_bullets(b: dict) -> list[str] | None:
    """Render status-category or priority bullets as coloured panels."""
    if b["type"] != "list" or b["ordered"]:
        return None
    out: list[str] = []
    matched = 0
    for it in b["items"]:
        text = it["text"]
        m = re.match(r"^(Confirmed|Unclear|Missing)([^:]*):\s*(.*)$", text)
        if m:
            key, suffix, rest = m.group(1), m.group(2), m.group(3)
            color, bg = CAT_COLORS[key]
            label = key + suffix + ":"
            out.append(
                f"#category-panel({q(label)}, {color}, {bg})[\n"
                f"  #par(justify: false, first-line-indent: 0pt, spacing: 0pt)[{esc(rest)}]\n"
                "]\n"
            )
            matched += 1
            continue
        m = re.match(r"^(Priority \d+) \((High|Medium|Low)\):\s*(.*)$", text)
        if m:
            head, level, rest = m.group(1), m.group(2), m.group(3)
            color, bg = PRIORITY_STYLES[level]
            label = f"{head} ({level}):"
            out.append(
                f"#category-panel({q(label)}, {color}, {bg})[\n"
                f"  #par(justify: false, first-line-indent: 0pt, spacing: 0pt)[{esc(rest)}]\n"
                "]\n"
            )
            matched += 1
            continue
    if matched == len(b["items"]) and matched > 0:
        return out
    return None


# ---------------------------------------------------------------------------
# Chapter renderers
# ---------------------------------------------------------------------------

def render_ch1(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    for sec in ch["sections"]:
        out.append(sec_heading(sec))
        if sec["num"] == "1.2":
            inserted = False
            for b in sec["blocks"]:
                if b["type"] == "list" and b["ordered"] and not inserted:
                    out.append(
                        figure_block(
                            1,
                            "Five unknown decisions hidden in one five-word request.",
                            "diagram-decisions()",
                        )
                    )
                    inserted = True
                out += render_block(b)
        elif sec["num"] == "1.3":
            for b in sec["blocks"]:
                if b["type"] == "list" and not b["ordered"]:
                    out += render_risk_cards(b["items"])
                else:
                    out += render_block(b)
        else:
            out += render_blocks(sec["blocks"])
    return out


def render_ch2(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    for sec in ch["sections"]:
        out.append(sec_heading(sec))
        if sec["num"] == "2.1":
            colors = ["blue", "teal", "navy"]
            for b in sec["blocks"]:
                if b["type"] == "list" and b["ordered"]:
                    for idx, it in enumerate(b["items"]):
                        rows: list[tuple[str, str]] = []
                        for cb in it["blocks"]:
                            if cb["type"] == "list":
                                for sub in cb["items"]:
                                    txt = sub["text"]
                                    if ": " in txt:
                                        label, rest = txt.split(": ", 1)
                                        rows.append((label + ":", rest))
                                    else:
                                        rows.append(("", txt))
                        rows_code = ",\n".join(
                            f"    ({q(lab)}, {q(rest)})" for lab, rest in rows
                        )
                        out.append(
                            f'#user-card({q(str(idx + 1))}, {q(it["text"])}, '
                            f"{colors[idx % len(colors)]}, (\n{rows_code},\n))"
                        )
                else:
                    out += render_block(b)
        else:
            out += render_blocks(sec["blocks"])
    return out


def render_ch3(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    for sec in ch["sections"]:
        out.append(sec_heading(sec))
        if sec["num"] == "3.3":
            colors = ["blue", "teal", "navy", "blue"]
            for b in sec["blocks"]:
                if b["type"] == "list" and b["ordered"]:
                    for idx, it in enumerate(b["items"]):
                        body: list[str] = []
                        for cb in it["blocks"]:
                            if cb["type"] == "list" and not cb["ordered"]:
                                all_cat = all(
                                    re.match(r"^(Confirmed|Unclear|Missing):\s+", s["text"])
                                    for s in cb["items"]
                                )
                                if all_cat:
                                    for sub in cb["items"]:
                                        m2 = re.match(
                                            r"^(Confirmed|Unclear|Missing):\s+(.*)$",
                                            sub["text"],
                                        )
                                        key, rest = m2.group(1), m2.group(2)
                                        color, bg = CAT_COLORS[key]
                                        body.append(
                                            f'#category-panel("{key}:", {color}, {bg})[\n'
                                            "  #par(justify: false, first-line-indent: 0pt, "
                                            f"spacing: 0pt)[{esc(rest)}]\n"
                                            "]"
                                        )
                                else:
                                    body += render_list_generic(cb, depth=0)
                            else:
                                body += render_block(cb)
                        out.append(
                            wrap_card(str(idx + 1), colors[idx % len(colors)], it["text"], body)
                        )
                else:
                    out += render_block(b)
        elif sec["num"] == "3.4":
            for b in sec["blocks"]:
                if b["type"] == "list":
                    pairs: list[str] = []
                    for it in b["items"]:
                        text = it["text"]
                        if ": " in text:
                            title, rest = text.split(": ", 1)
                            pairs.append(f"  ({q(title)}, {q(rest)}),")
                        else:
                            pairs.append(f"  ({q(text)}, \"\"),")
                    out.append("#value-cards((\n" + "\n".join(pairs) + "\n), blue)")
                else:
                    out += render_block(b)
        else:
            out += render_blocks(sec["blocks"])
    return out


def render_step_body(blocks: list[dict]) -> list[str]:
    out: list[str] = []
    for b in blocks:
        special = render_special_bullets(b)
        if special is not None:
            out += special
        else:
            out += render_block(b)
    return out


def render_walkthrough(blocks: list[dict]) -> list[str]:
    out: list[str] = []
    mode: str | None = None
    for b in blocks:
        if b["type"] == "label":
            out.append(render_label(b["text"]))
            if "Draft Brief" in b["text"]:
                mode = "draft"
            elif "Client Questions" in b["text"]:
                mode = "questions"
            else:
                mode = None
            continue
        if mode == "draft" and b["type"] == "list":
            out += render_kv_table(b["items"])
            mode = None
            continue
        if mode == "questions" and b["type"] == "list":
            out += render_priority_list(b["items"])
            mode = None
            continue
        out += render_block(b)
    return out


def render_ch4(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    for sec in ch["sections"]:
        out.append(sec_heading(sec))
        if sec["num"] == "4.1":
            blocks = sec["blocks"]
            idx = 0
            intro: list[str] = []
            while idx < len(blocks) and blocks[idx]["type"] != "label":
                intro += render_block(blocks[idx])
                idx += 1
            out += intro
            out.append(
                figure_block(
                    2,
                    "The six-step BriefReady workflow, from a pasted request to a copy-ready brief and client questions.",
                    "diagram-workflow()",
                )
            )
            while idx < len(blocks):
                cur = blocks[idx]
                if cur["type"] == "label" and cur["text"].startswith("Step "):
                    mstep = re.match(r"^Step (\d+):\s+(.*)$", cur["text"])
                    nstep, title = mstep.group(1), mstep.group(2)
                    idx += 1
                    step_blocks: list[dict] = []
                    while idx < len(blocks) and blocks[idx]["type"] != "label":
                        step_blocks.append(blocks[idx])
                        idx += 1
                    body = render_step_body(step_blocks)
                    out.append(
                        f"#step-block({q(nstep)}, {q(title)})[\n" + "\n".join(body) + "\n]"
                    )
                else:
                    idx += 1
        elif sec["num"] == "4.2":
            out += render_walkthrough(sec["blocks"])
        else:
            out += render_blocks(sec["blocks"])
    return out


def render_ch5(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    colors = ["blue", "teal", "navy", "blue", "teal", "navy", "blue", "teal"]
    for b in ch["blocks"]:
        if b["type"] == "list" and b["ordered"]:
            for idx, it in enumerate(b["items"]):
                body = render_blocks(it["blocks"])
                out.append(wrap_card(str(idx + 1), colors[idx % len(colors)], it["text"], body))
        else:
            out += render_block(b)
    return out


def render_ch6(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    out += render_blocks(ch["blocks"])
    out.append(
        figure_block(
            3,
            "Planned architecture: frontend, backend, analysis engine, and hosting layers.",
            "diagram-stack()",
        )
    )
    for sec in ch["sections"]:
        out.append(sec_heading(sec))
        if sec["num"] in ("6.1", "6.2", "6.5"):
            for b in sec["blocks"]:
                if b["type"] == "list" and not b["ordered"]:
                    out += render_kv_table(b["items"])
                else:
                    out += render_block(b)
        elif sec["num"] == "6.3":
            inserted = False
            for b in sec["blocks"]:
                if b["type"] == "list" and b["ordered"] and not inserted:
                    out.append(
                        figure_block(
                            4,
                            "Two-part hybrid analysis pipeline with schema validation and quote verification.",
                            "diagram-pipeline()",
                        )
                    )
                    inserted = True
                    colors = ["blue", "teal"]
                    for idx, it in enumerate(b["items"]):
                        body: list[str] = []
                        for cb in it["blocks"]:
                            body += render_block(cb)
                        out.append(
                            wrap_card(str(idx + 1), colors[idx % len(colors)], it["text"], body)
                        )
                else:
                    out += render_block(b)
        elif sec["num"] == "6.4":
            for b in sec["blocks"]:
                if b["type"] == "list":
                    out += render_key_bullets(b["items"])
                else:
                    out += render_block(b)
        else:
            out += render_blocks(sec["blocks"])
    return out


def render_ch7(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    out += render_blocks(ch["blocks"])
    for sec in ch["sections"]:
        out.append(sec_heading(sec))
        color = "navy" if sec["num"] == "7.1" else "teal"
        for b in sec["blocks"]:
            if b["type"] == "list" and not b["ordered"]:
                profile: list[tuple[str, str]] = []
                responsibilities: dict | None = None
                for it in b["items"]:
                    text = it["text"]
                    if text == "Core Responsibilities:":
                        for cb in it["blocks"]:
                            if cb["type"] == "list":
                                responsibilities = cb
                    elif ": " in text:
                        key, val = text.split(": ", 1)
                        profile.append((key + ":", val))
                if profile:
                    rows = ",\n".join(f"  ({q(k)}, {q(v)})" for k, v in profile)
                    out.append(f'#team-card("Profile & Role", (\n{rows},\n), color: {color})')
                if responsibilities is not None:
                    out.append(render_label("Core Responsibilities:"))
                    out += render_list_generic(responsibilities, depth=0, color=color)
            else:
                out += render_block(b)
    return out


def render_ch8(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    out += render_blocks(ch["blocks"])
    out.append(
        figure_block(
            5,
            "The three-round development roadmap: Plan, Build, and Finish.",
            "diagram-roadmap()",
        )
    )
    round_colors = {"8.1": "navy", "8.2": "blue", "8.3": "teal"}
    for sec in ch["sections"]:
        out.append(sec_heading(sec))
        color = round_colors.get(sec["num"], "blue")
        for b in sec["blocks"]:
            if b["type"] == "list" and not b["ordered"]:
                objectives: list[str] = []
                deliverables: list[str] = []
                for it in b["items"]:
                    label = it["text"].strip().rstrip(":").lower()
                    target = objectives if label.startswith("objective") else deliverables
                    for cb in it["blocks"]:
                        if cb["type"] == "list":
                            for sub in cb["items"]:
                                target.append(f"[{esc(sub['text'])}]")
                objs = "(" + ", ".join(objectives) + ",)" if objectives else "()"
                dels = "(" + ", ".join(deliverables) + ",)" if deliverables else "()"
                rnd = sec["num"].split(".")[1] if sec["num"] else ""
                out.append(
                    f"#round-card({q('ROUND ' + rnd)}, "
                    f"\"Objectives & Deliverables\", {color}, {objs}, {dels})"
                )
            else:
                out += render_block(b)
    return out


def render_card_chapter(ch: dict, palette: list[str]) -> list[str]:
    out = [ch_heading(ch)]
    for b in ch["blocks"]:
        if b["type"] == "list" and b["ordered"]:
            for idx, it in enumerate(b["items"]):
                body: list[str] = []
                for cb in it["blocks"]:
                    if (
                        cb["type"] == "list"
                        and not cb["ordered"]
                        and len(cb["items"]) == 1
                        and not cb["items"][0]["blocks"]
                    ):
                        body.append(render_para(cb["items"][0]["text"]))
                    else:
                        body += render_block(cb)
                out.append(wrap_card(str(idx + 1), palette[idx % len(palette)], it["text"], body))
        else:
            out += render_block(b)
    return out


def render_ch11(ch: dict) -> list[str]:
    out = [ch_heading(ch)]
    blocks = ch["blocks"]
    i = 0
    pending_label: str | None = None
    cards: list[str] = []
    while i < len(blocks):
        b = blocks[i]
        if b["type"] == "label":
            pending_label = b["text"]
            i += 1
            continue
        if b["type"] == "list" and not b["ordered"]:
            pairs: list[tuple[str, str]] = []
            for it in b["items"]:
                text = it["text"]
                if ": " in text:
                    key, val = text.split(": ", 1)
                    pairs.append((key, val))
                else:
                    pairs.append((text, ""))
            if pending_label and pending_label.startswith("Participant"):
                title = pending_label.rstrip(":")
                rows = ",\n".join(f"  ({q(k)}, {q(v)})" for k, v in pairs)
                cvar = "teal" if "2" in title else "navy"
                cards.append(f"participant-card({q(title)}, {cvar}, (\n{rows},\n))")
            pending_label = None
            i += 1
            continue
        out += render_block(b)
        i += 1
    if cards:
        out.append("#participant-grid(\n" + ",\n".join(cards) + ",\n)")
    return out


def render_disclosures(ch: dict) -> list[str]:
    out: list[str] = []
    colors = ["navy", "blue"]
    for b in ch["blocks"]:
        if b["type"] == "list" and b["ordered"]:
            for idx, it in enumerate(b["items"]):
                title = it["text"].rstrip(":")
                body = render_blocks(it["blocks"])
                out.append(wrap_card(str(idx + 1), colors[idx % len(colors)], title, body))
        else:
            out += render_block(b)
    return out


def render_chapter(ch: dict) -> list[str]:
    num = ch["num"]
    if num == "1":
        return render_ch1(ch)
    if num == "2":
        return render_ch2(ch)
    if num == "3":
        return render_ch3(ch)
    if num == "4":
        return render_ch4(ch)
    if num == "5":
        return render_ch5(ch)
    if num == "6":
        return render_ch6(ch)
    if num == "7":
        return render_ch7(ch)
    if num == "8":
        return render_ch8(ch)
    if num == "9":
        return render_card_chapter(ch, ["blue", "teal", "navy", "blue", "teal"])
    if num == "10":
        return render_card_chapter(ch, ["teal", "blue", "navy", "teal", "blue", "navy"])
    if num == "11":
        return render_ch11(ch)
    return [ch_heading(ch)] + render_disclosures(ch)


# ---------------------------------------------------------------------------
# Build entry point
# ---------------------------------------------------------------------------

def build_content(lines: list[str]) -> tuple[list[str], str, list[str]]:
    title_line = ""
    metadata: list[str] = []
    i = 0
    while i < len(lines):
        stripped = lines[i].strip()
        if not stripped or re.fullmatch(r"=+", stripped):
            i += 1
            continue
        if stripped.startswith(("PROJECT TITLE:", "SUBMISSION STAGE:", "EVENT:", "INSTITUTION:")):
            metadata.append(stripped)
            i += 1
            continue
        if not title_line and "ROUND 1 SUBMISSION" in stripped:
            title_line = re.sub(
                r"\s*\(EXPANDED EDITION\)\s*$", "", stripped, flags=re.IGNORECASE
            )
            i += 1
            continue
        break

    chapters = parse_document(lines[i:])
    out = [
        "// Auto-generated by build.py from BriefReady Round 1 PDF.txt",
        "// Content begins after the line: 'content to add in the final pdf:'",
        '#import "blocks.typ": *',
        "#cover(",
        f"  {q(title_line)},",
        "  (",
    ]
    for m in metadata:
        if ": " in m:
            k, v = m.split(": ", 1)
            out.append(f"    ({q(k + ':')}, {q(v)}),")
        else:
            out.append(f"    ({q(m)}, \"\"),")
    out += [
        "  ),",
        ")",
        '#set page(numbering: "1")',
        "#counter(page).update(1)",
        "// Chapter 1 and onward use the smaller body type size",
        "#set text(size: fs(10.6pt))",
    ]
    for ch in chapters:
        out += render_chapter(ch)
    return out, title_line, metadata


def main() -> int:
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    try:
        marker_idx = next(i for i, l in enumerate(lines) if MARKER.lower() in l.lower())
    except StopIteration:
        print(f"Marker line not found: {MARKER}", file=sys.stderr)
        return 1
    content_lines = lines[marker_idx + 1 :]
    while content_lines and not content_lines[-1].strip():
        content_lines.pop()

    # Final participant and institution details supplied by the team.
    replacements = {
        "- College: SRTTC, Kamshet": "- Institution: SRTTC, Kamshet",
        "- Full Name: Manasvi Waghmare": "- Full Name: Manasvi Prakash Waghmare",
        "- Academic Year & Branch: Third Year, Computer Engineering": (
            "- Academic Year & Branch: Third Year, B.E. Computer Engineering"
        ),
    }
    replaced: list[str] = []
    for line in content_lines:
        for old, new in replacements.items():
            line = line.replace(old, new)
        replaced.append(line)
    content_lines = replaced

    body, _, _ = build_content(content_lines)
    CONTENT_TYP.write_text("\n".join(body) + "\n", encoding="utf-8")

    styles = (HERE / "styles.typ").read_text(encoding="utf-8")
    MAIN_TYP.write_text(
        styles + '\n#import "blocks.typ": *\n#include "content.typ"\n',
        encoding="utf-8",
    )

    result = subprocess.run(
        ["typst", "compile", str(MAIN_TYP), str(PDF)],
        cwd=HERE,
        capture_output=True,
        text=True,
    )
    if result.stdout.strip():
        print(result.stdout.strip())
    if result.stderr.strip():
        print(result.stderr.strip(), file=sys.stderr)
    if result.returncode != 0:
        return result.returncode

    print(
        f"Built {PDF} from source lines {marker_idx + 2}-{marker_idx + 1 + len(content_lines)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
