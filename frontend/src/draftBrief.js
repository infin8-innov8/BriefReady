import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import { jsPDF } from 'jspdf'

export const DRAFT_BRIEF_FIELDS = [
  ['project_goal', 'Project goal'],
  ['target_users', 'Target users'],
  ['scope_and_pages', 'Scope & pages'],
  ['core_features', 'Core features'],
  ['content_and_asset_ownership', 'Content & asset ownership'],
  ['timeline_and_deadline', 'Timeline & deadline'],
  ['constraints_and_quality', 'Constraints & quality'],
  ['definition_of_done', 'Definition of done'],
]

export function isPendingValue(value) {
  if (Array.isArray(value)) {
    return (
      value.length === 0 ||
      value.every((item) => String(item).trim().toLowerCase().startsWith('to be confirmed'))
    )
  }
  return !value || String(value).trim().toLowerCase().startsWith('to be confirmed')
}

export function getDraftBriefRows(draftBrief) {
  return DRAFT_BRIEF_FIELDS.map(([key, label]) => {
    const rawValue = draftBrief?.[key]
    const value = Array.isArray(rawValue)
      ? rawValue
          .map((item) => String(item).trim())
          .filter(Boolean)
          .join(' · ')
      : String(rawValue || 'To be confirmed').trim()
    return {
      label,
      value: value || 'To be confirmed',
      pending: isPendingValue(rawValue),
    }
  })
}

function buildExportModel(analysis, projectName) {
  const title = String(
    projectName ||
      analysis?.project_name ||
      analysis?.project_type_detected ||
      'Draft Project Brief',
  ).trim()
  return {
    title: title || 'Draft Project Brief',
    projectType: String(analysis?.project_type_detected || 'To be confirmed').trim(),
    rows: getDraftBriefRows(analysis?.draft_brief),
  }
}

function buildMarkdown(model) {
  const lines = [`# ${model.title}`, '', `**Project type:** ${model.projectType}`, '']
  model.rows.forEach((row) => {
    lines.push(`## ${row.label}`, '', row.value, '')
  })
  return `${lines.join('\n').trim()}\n`
}

function buildText(model) {
  return [
    model.title,
    '',
    `Project type: ${model.projectType}`,
    '',
    ...model.rows.map((row) => `${row.label}: ${row.value}`),
    '',
  ].join('\n')
}

function pdfText(value) {
  return String(value)
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/\u00a0/g, ' ')
}

function buildPdf(model) {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  })
  const margin = 56
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const maxWidth = pageWidth - margin * 2
  let cursorY = margin

  function writeBlock(text, { size = 11, style = 'normal', color = [28, 36, 48], gap = 8 } = {}) {
    pdf.setFont('helvetica', style)
    pdf.setFontSize(size)
    pdf.setTextColor(...color)
    const lineHeight = size * 1.45
    const lines = pdf.splitTextToSize(pdfText(text), maxWidth)
    lines.forEach((line) => {
      if (cursorY + lineHeight > pageHeight - margin - 18) {
        pdf.addPage()
        cursorY = margin
      }
      pdf.text(line, margin, cursorY)
      cursorY += lineHeight
    })
    cursorY += gap
  }

  writeBlock(model.title, { size: 22, style: 'bold', color: [22, 50, 79], gap: 6 })
  writeBlock(`Project type: ${model.projectType}`, {
    size: 11,
    color: [91, 103, 118],
    gap: 22,
  })
  model.rows.forEach((row) => {
    writeBlock(row.label, { size: 10, style: 'bold', color: [31, 122, 140], gap: 4 })
    writeBlock(row.value, { size: 11, gap: 16 })
  })

  const pageCount = pdf.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(120, 130, 140)
    pdf.text(`BriefReady · ${page} / ${pageCount}`, pageWidth / 2, pageHeight - 26, {
      align: 'center',
    })
  }
  return pdf.output('blob')
}

function buildDocx(model) {
  const children = [
    new Paragraph({
      text: model.title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Project type: ', bold: true }),
        new TextRun(model.projectType),
      ],
      spacing: { after: 240 },
    }),
  ]

  model.rows.forEach((row) => {
    children.push(
      new Paragraph({
        text: row.label,
        heading: HeadingLevel.HEADING_2,
      }),
      new Paragraph({
        children: [new TextRun(row.value)],
        spacing: { after: 180 },
      }),
    )
  })

  return new Document({
    creator: 'BriefReady',
    title: model.title,
    sections: [{ children }],
  })
}

function slugifyFilename(value) {
  const slug = String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || 'brief'
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadDraftBrief(format, { analysis, projectName }) {
  const model = buildExportModel(analysis, projectName)
  const filename = `${slugifyFilename(projectName || model.title)}-draft-brief`

  if (format === 'md') {
    triggerDownload(
      new Blob([buildMarkdown(model)], { type: 'text/markdown;charset=utf-8' }),
      `${filename}.md`,
    )
    return
  }
  if (format === 'txt') {
    triggerDownload(
      new Blob([buildText(model)], { type: 'text/plain;charset=utf-8' }),
      `${filename}.txt`,
    )
    return
  }
  if (format === 'docx') {
    const blob = await Packer.toBlob(buildDocx(model))
    triggerDownload(blob, `${filename}.docx`)
    return
  }
  if (format === 'pdf') {
    triggerDownload(buildPdf(model), `${filename}.pdf`)
    return
  }
  throw new Error('Unsupported export format.')
}
