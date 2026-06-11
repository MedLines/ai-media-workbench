import type { AssistantQaContent, Chapter, ExtractedItem, QaBlock, QaMessage, TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'

interface ReportProject {
  title: string
  description: string
  runtimeMode: string
  jobState: { status: string; progress: number; error?: string }
  chapters: Chapter[]
  extractedItems: ExtractedItem[]
  qaMessages: QaMessage[]
  transcript: TranscriptSegment[]
}

function formatJobState(state: ReportProject['jobState']): string {
  if (state.status === 'error') {
    return `${state.status} (${state.error})`
  }
  return `${state.status} (${state.progress}%)`
}

function formatCitationRanges(item: ExtractedItem): string {
  if (!item.citations.ranges.length) return ''
  return item.citations.ranges
    .map((r) => `${formatTime(r.startMs)}–${formatTime(r.endMs)}`)
    .join(', ')
}

function formatBlockCitations(ranges: Array<{ segmentId: string; startMs: number; endMs: number }>): string[] {
  if (!ranges.length) return []
  const lines = ['', '*Citations:*']
  for (const r of ranges) {
    lines.push(`  - ${formatTime(r.startMs)}–${formatTime(r.endMs)} (${r.segmentId})`)
  }
  return lines
}

function formatQaBlock(block: QaBlock): string {
  if (block.kind === 'paragraph') {
    return [block.text, ...formatBlockCitations(block.citations?.ranges ?? [])].join('\n')
  }
  if (block.kind === 'quote') {
    const lines = [`> ${block.text}`]
    if (block.attribution) lines.push(`> — ${block.attribution}`)
    lines.push(...formatBlockCitations(block.citations?.ranges ?? []))
    return lines.join('\n')
  }
  const lines = block.items.map((item) => `- ${item}`)
  lines.push(...formatBlockCitations(block.citations?.ranges ?? []))
  return lines.join('\n')
}

function formatAnswerContent(content: AssistantQaContent): string {
  if (typeof content === 'string') return content
  if ('kind' in content && content.kind === 'blocks') {
    return content.blocks.map(formatQaBlock).join('\n\n')
  }
  const lines = ['text' in content ? content.text : '']
  lines.push(...formatBlockCitations(content.citations?.ranges ?? []))
  return lines.join('\n')
}

const itemTypeLabel: Record<ExtractedItem['type'], string> = {
  quote: 'Quote',
  insight: 'Insight',
  key_moment: 'Key moment',
}

export function buildProjectReport(project: ReportProject): string {
  const lines: string[] = []

  lines.push(`# ${project.title}`)
  lines.push('')

  if (project.description) {
    lines.push(`> ${project.description}`)
    lines.push('')
  }

  lines.push(`**Mode:** ${project.runtimeMode}  `)
  lines.push(`**Status:** ${formatJobState(project.jobState)}  `)
  lines.push('')

  if (project.chapters.length > 0) {
    lines.push('## Chapters')
    lines.push('')
    for (const ch of project.chapters) {
      lines.push(`### ${ch.title}`)
      lines.push('')
      lines.push(`\`${formatTime(ch.startMs)} – ${formatTime(ch.endMs)}\``)
      lines.push('')
      lines.push(ch.summary)
      lines.push('')
    }
  }

  if (project.extractedItems.length > 0) {
    lines.push('## Extracted items')
    lines.push('')
    for (const item of project.extractedItems) {
      const label = itemTypeLabel[item.type] ?? item.type
      lines.push(`### [${label}] ${item.title}`)
      lines.push('')
      if (item.citations.ranges.length > 0) {
        lines.push(`*Timestamp: ${formatTime(item.timestamp)} · ${formatCitationRanges(item)}*`)
        lines.push('')
      } else {
        lines.push(`*Timestamp: ${formatTime(item.timestamp)}*`)
        lines.push('')
      }
      lines.push(item.content)
      lines.push('')
    }
  }

  if (project.qaMessages.length > 0) {
    lines.push('## Q&A')
    lines.push('')
    for (const msg of project.qaMessages) {
      if (msg.role === 'user') {
        lines.push(`**Q:** ${msg.content}`)
        lines.push('')
      } else {
        const content = typeof msg.content === 'string' ? msg.content : formatAnswerContent(msg.content)
        lines.push(`**A:** ${content}`)
        lines.push('')
      }
    }
  }

  if (project.transcript.length > 0) {
    lines.push('## Transcript')
    lines.push('')
    for (const seg of project.transcript) {
      const speaker = seg.speaker ? `**${seg.speaker}** ` : ''
      lines.push(`- \`${formatTime(seg.startMs)} – ${formatTime(seg.endMs)}\` ${speaker}${seg.text}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}