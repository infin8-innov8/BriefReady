import { Document, HeadingLevel, ImageRun, Packer, Paragraph, TextRun } from 'docx'
import { jsPDF } from 'jspdf'
import brandLogoDataUrl from './assets/briefready-logo.png?inline'
import notoSansRegularDataUrl from './assets/NotoSans-Regular.ttf?inline'
import notoSansBoldDataUrl from './assets/NotoSans-Bold.ttf?inline'

const BRAND_NAME = 'BriefReady'
const PDF_FONT = 'BriefSans'
const LOGO_ASPECT_RATIO = 480 / 248
const TEXT_BRAND_HEADER = [
  '  .-----..-----.',
  '  |  o  ||  o  |',
  "  '-----''-----'",
  '      BriefReady',
].join('\n')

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

function getChecklistItems(checklist) {
  return (Array.isArray(checklist) ? checklist : [])
    .map((item) => ({
      text: String(item?.item || '').trim(),
      confirmed: String(item?.status || '').trim().toLowerCase() === 'confirmed',
    }))
    .filter((item) => item.text)
    .map((item) => ({
      ...item,
      status: item.confirmed ? 'Confirmed' : 'To be confirmed',
    }))
}

function resolveDocumentTitle(analysis, projectName, fallback) {
  const title = String(
    projectName ||
      analysis?.project_name ||
      analysis?.project_type_detected ||
      fallback,
  ).trim()
  return title || fallback
}

function normalizeApproval(approval) {
  if (!approval || typeof approval !== 'object') return null
  const clientName = String(approval.clientName || '').trim()
  if (!clientName) return null
  return {
    clientName,
    clientCompany: String(approval.clientCompany || '').trim(),
    submittedAt: String(approval.submittedAt || '').trim(),
    statusLabel: String(approval.statusLabel || 'Approved').trim() || 'Approved',
  }
}

function formatApprovalDate(isoDate) {
  if (!isoDate) return ''
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function approvalClientLine(approval) {
  return `${approval.clientName}${approval.clientCompany ? ` · ${approval.clientCompany}` : ''}`
}

function formatExportedAt(isoDate) {
  if (!isoDate) return ''
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date)
}

function buildDraftBriefModel(analysis, projectName, approval = null) {
  return {
    kind: 'brief',
    kindLabel: 'Draft Brief',
    filenameSuffix: 'draft-brief',
    title: resolveDocumentTitle(analysis, projectName, 'Draft Project Brief'),
    projectType: String(analysis?.project_type_detected || 'To be confirmed').trim(),
    rows: getDraftBriefRows(analysis?.draft_brief),
    approval: normalizeApproval(approval),
  }
}

function buildApprovedBriefModel(analysis, projectName, approval) {
  return {
    ...buildDraftBriefModel(analysis, projectName, approval),
    kindLabel: 'Client-Approved Brief',
    filenameSuffix: 'approved-brief',
  }
}

function buildChecklistModel(analysis, projectName) {
  return {
    kind: 'checklist',
    kindLabel: 'Deliverables Checklist',
    filenameSuffix: 'checklist',
    title: resolveDocumentTitle(analysis, projectName, 'Deliverables Checklist'),
    projectType: String(analysis?.project_type_detected || 'To be confirmed').trim(),
    items: getChecklistItems(analysis?.deliverables_checklist),
  }
}

function checklistMarkdownLine(item) {
  const box = item.confirmed ? 'x' : ' '
  return `- [${box}] ${item.text} — ${item.status}`
}

function checklistTextLine(item) {
  const box = item.confirmed ? 'x' : ' '
  return `- [${box}] ${item.text} — ${item.status}`
}

function buildMarkdown(model) {
  const lines = [
    `![${BRAND_NAME} logo](${brandLogoDataUrl})`,
    '',
    `**${BRAND_NAME}** · ${model.kindLabel}`,
    '',
    `# ${model.title}`,
    '',
    `**Project type:** ${model.projectType}`,
    '',
  ]
  const exportedAt = formatExportedAt(model.exportedAt)
  if (exportedAt) lines.push(`**Downloaded on:** ${exportedAt}`, '')

  if (model.approval) {
    lines.push(
      `**${model.approval.statusLabel} by:** ${approvalClientLine(model.approval)}`,
      '',
    )
    const approvedOn = formatApprovalDate(model.approval.submittedAt)
    if (approvedOn) lines.push(`**Approved on:** ${approvedOn}`, '')
  }

  if (model.kind === 'checklist') {
    lines.push('## Deliverables checklist', '')
    if (model.items.length > 0) {
      model.items.forEach((item) => lines.push(checklistMarkdownLine(item)))
    } else {
      lines.push('- To be confirmed')
    }
  } else {
    model.rows.forEach((row) => {
      lines.push(`## ${row.label}`, '', row.value, '')
    })
  }

  return `${lines.join('\n').trim()}\n`
}

function buildText(model) {
  const lines = [
    TEXT_BRAND_HEADER,
    '',
    `${BRAND_NAME} · ${model.kindLabel}`,
    model.title,
    '',
    `Project type: ${model.projectType}`,
    '',
  ]
  const exportedAt = formatExportedAt(model.exportedAt)
  if (exportedAt) lines.push(`Downloaded on: ${exportedAt}`, '')

  if (model.approval) {
    lines.push(`${model.approval.statusLabel} by: ${approvalClientLine(model.approval)}`)
    const approvedOn = formatApprovalDate(model.approval.submittedAt)
    if (approvedOn) lines.push(`Approved on: ${approvedOn}`)
    lines.push('')
  }

  if (model.kind === 'checklist') {
    lines.push('Deliverables checklist:', '')
    if (model.items.length > 0) {
      model.items.forEach((item) => lines.push(checklistTextLine(item)))
    } else {
      lines.push('- To be confirmed')
    }
    lines.push('')
  } else {
    model.rows.forEach((row) => lines.push(`${row.label}: ${row.value}`))
    lines.push('')
  }

  return lines.join('\n')
}

function pdfText(value) {
  return String(value).replace(/\u00a0/g, ' ')
}

function pdfFontBase64(dataUrl) {
  const marker = 'base64,'
  const index = dataUrl.indexOf(marker)
  return index >= 0 ? dataUrl.slice(index + marker.length) : dataUrl
}

function buildPdf(model) {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  })
  pdf.addFileToVFS('NotoSans-Regular.ttf', pdfFontBase64(notoSansRegularDataUrl))
  pdf.addFileToVFS('NotoSans-Bold.ttf', pdfFontBase64(notoSansBoldDataUrl))
  pdf.addFont('NotoSans-Regular.ttf', PDF_FONT, 'normal')
  pdf.addFont('NotoSans-Bold.ttf', PDF_FONT, 'bold')
  const margin = 56
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const maxWidth = pageWidth - margin * 2
  let cursorY = margin

  function drawBrandHeader() {
    const logoWidth = 52
    const logoHeight = logoWidth / LOGO_ASPECT_RATIO
    pdf.addImage(brandLogoDataUrl, 'PNG', margin, cursorY, logoWidth, logoHeight)
    pdf.setFont(PDF_FONT, 'bold')
    pdf.setFontSize(20)
    pdf.setTextColor(22, 50, 79)
    pdf.text(BRAND_NAME, margin + logoWidth + 9, cursorY + logoHeight * 0.62)

    cursorY += logoHeight + 8
    pdf.setDrawColor(223, 230, 236)
    pdf.setLineWidth(0.7)
    pdf.line(margin, cursorY, pageWidth - margin, cursorY)
    cursorY += 22
  }

  function addPage() {
    pdf.addPage()
    cursorY = margin
    drawBrandHeader()
  }

  function writeBlock(text, { size = 11, style = 'normal', color = [28, 36, 48], gap = 8 } = {}) {
    pdf.setFont(PDF_FONT, style)
    pdf.setFontSize(size)
    pdf.setTextColor(...color)
    const lineHeight = size * 1.45
    const lines = pdf.splitTextToSize(pdfText(text), maxWidth)
    lines.forEach((line) => {
      if (cursorY + lineHeight > pageHeight - margin - 18) addPage()
      pdf.text(line, margin, cursorY)
      cursorY += lineHeight
    })
    cursorY += gap
  }

  drawBrandHeader()
  writeBlock(model.title, { size: 22, style: 'bold', color: [22, 50, 79], gap: 6 })
  writeBlock(`Project type: ${model.projectType}`, {
    size: 11,
    color: [91, 103, 118],
    gap: 2,
  })
  const exportedAt = formatExportedAt(model.exportedAt)
  if (exportedAt) {
    writeBlock(`Downloaded on: ${exportedAt}`, {
      size: 9,
      color: [91, 103, 118],
      gap: model.approval ? 14 : 22,
    })
  }

  if (model.approval) {
    writeBlock(model.approval.statusLabel.toUpperCase(), {
      size: 9,
      style: 'bold',
      color: [31, 122, 140],
      gap: 3,
    })
    writeBlock(`${model.approval.statusLabel} by ${approvalClientLine(model.approval)}`, {
      size: 11,
      style: 'bold',
      color: [22, 50, 79],
      gap: 3,
    })
    const approvedOn = formatApprovalDate(model.approval.submittedAt)
    writeBlock(approvedOn ? `Approved on: ${approvedOn}` : 'Client sign-off recorded in BriefReady.', {
      size: 9,
      color: [91, 103, 118],
      gap: 22,
    })
  }

  if (model.kind === 'checklist') {
    writeBlock('Deliverables checklist', {
      size: 12,
      style: 'bold',
      color: [31, 122, 140],
      gap: 10,
    })
    if (model.items.length > 0) {
      model.items.forEach((item) => {
        const box = item.confirmed ? '[x]' : '[ ]'
        writeBlock(`${box} ${item.text}`, { size: 11, gap: 2 })
        writeBlock(`Status: ${item.status}`, {
          size: 9,
          style: 'bold',
          color: item.confirmed ? [31, 122, 140] : [173, 102, 16],
          gap: 14,
        })
      })
    } else {
      writeBlock('To be confirmed', { size: 11, gap: 12 })
    }
  } else {
    model.rows.forEach((row) => {
      writeBlock(row.label, { size: 10, style: 'bold', color: [31, 122, 140], gap: 4 })
      writeBlock(row.value, { size: 11, gap: 16 })
    })
  }

  const pageCount = pdf.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page)
    pdf.setFont(PDF_FONT, 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(120, 130, 140)
    pdf.text(`${BRAND_NAME} · ${page} / ${pageCount}`, pageWidth / 2, pageHeight - 26, {
      align: 'center',
    })
  }
  return pdf.output('blob')
}

function brandDocxHeadline() {
  return new Paragraph({
    children: [
      new ImageRun({
        type: 'png',
        data: brandLogoDataUrl,
        transformation: { width: 60, height: 31 },
        altText: {
          name: `${BRAND_NAME} logo`,
          title: `${BRAND_NAME} logo`,
          description: `${BRAND_NAME} logo`,
        },
      }),
      new TextRun({
        text: `  ${BRAND_NAME}`,
        bold: true,
        size: 34,
        font: 'Georgia',
        color: '16324F',
      }),
    ],
    spacing: { after: 240 },
  })
}

function buildDocx(model) {
  const exportedAt = formatExportedAt(model.exportedAt)
  const children = [
    brandDocxHeadline(),
    new Paragraph({
      text: model.title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Project type: ', bold: true }),
        new TextRun(model.projectType),
      ],
      spacing: { after: exportedAt ? 80 : 240 },
    }),
  ]
  if (exportedAt) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'Downloaded on: ', bold: true, size: 18, color: '5B6776' }),
          new TextRun({ text: exportedAt, size: 18, color: '5B6776' }),
        ],
        spacing: { after: 200 },
      }),
    )
  }

  if (model.approval) {
    const approvedOn = formatApprovalDate(model.approval.submittedAt)
    children.push(
      new Paragraph({
        text: 'Client approval',
        heading: HeadingLevel.HEADING_2,
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `${model.approval.statusLabel} by: `,
            bold: true,
            color: '1F7A8C',
          }),
          new TextRun(approvalClientLine(model.approval)),
        ],
        spacing: { after: 100 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: approvedOn ? `Approved on: ${approvedOn}` : 'Client sign-off recorded in BriefReady.',
            italics: true,
          }),
        ],
        spacing: { after: 240 },
      }),
    )
  }

  if (model.kind === 'checklist') {
    children.push(
      new Paragraph({
        text: 'Deliverables checklist',
        heading: HeadingLevel.HEADING_2,
      }),
    )
    if (model.items.length > 0) {
      model.items.forEach((item) => {
        const box = item.confirmed ? '[x]' : '[ ]'
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${box} `,
                bold: true,
                color: item.confirmed ? '1F7A8C' : 'AD6610',
              }),
              new TextRun({ text: item.text }),
              new TextRun({
                text: ` — ${item.status}`,
                italics: true,
                color: item.confirmed ? '1F7A8C' : 'AD6610',
              }),
            ],
            spacing: { after: 120 },
          }),
        )
      })
    } else {
      children.push(new Paragraph({ text: 'To be confirmed', spacing: { after: 120 } }))
    }
  } else {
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
  }

  return new Document({
    creator: BRAND_NAME,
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

async function downloadDocument(format, model) {
  const stampedModel = { ...model, exportedAt: new Date().toISOString() }
  const filename = `${slugifyFilename(stampedModel.title)}-${stampedModel.filenameSuffix}`

  if (format === 'md') {
    triggerDownload(
      new Blob([buildMarkdown(stampedModel)], { type: 'text/markdown;charset=utf-8' }),
      `${filename}.md`,
    )
    return
  }
  if (format === 'txt') {
    triggerDownload(
      new Blob([buildText(stampedModel)], { type: 'text/plain;charset=utf-8' }),
      `${filename}.txt`,
    )
    return
  }
  if (format === 'docx') {
    const blob = await Packer.toBlob(buildDocx(stampedModel))
    triggerDownload(blob, `${filename}.docx`)
    return
  }
  if (format === 'pdf') {
    triggerDownload(buildPdf(stampedModel), `${filename}.pdf`)
    return
  }
  throw new Error('Unsupported export format.')
}

export async function downloadDraftBrief(format, { analysis, projectName }) {
  await downloadDocument(format, buildDraftBriefModel(analysis, projectName))
}

export async function downloadApprovedBrief(format, { analysis, projectName, approval }) {
  await downloadDocument(format, buildApprovedBriefModel(analysis, projectName, approval))
}

export async function downloadChecklist(format, { analysis, projectName }) {
  await downloadDocument(format, buildChecklistModel(analysis, projectName))
}
