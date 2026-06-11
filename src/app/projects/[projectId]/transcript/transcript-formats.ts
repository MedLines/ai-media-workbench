import { formatTime } from '@/lib/workbench/format-time'

export interface TranscriptProject {
  title: string
  description: string
  transcript: { startMs: number; endMs: number; speaker?: string; text: string }[]
}

export function formatSubtitleTimestamp(ms: number, separator: ',' | '.'): string {
  const totalMs = Math.max(0, Math.floor(ms))
  const hours = Math.floor(totalMs / 3_600_000)
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000)
  const seconds = Math.floor((totalMs % 60_000) / 1000)
  const millis = totalMs % 1000
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}${separator}${String(millis).padStart(3, '0')}`
}

function formatSegmentText(segment: TranscriptProject['transcript'][number]): string {
  const speaker = segment.speaker ? `${segment.speaker}: ` : ''
  return `${speaker}${segment.text}`
}

export function buildTranscriptText(project: TranscriptProject): string {
  const lines: string[] = []

  lines.push(project.title)
  lines.push('='.repeat(project.title.length))
  lines.push('')

  if (project.description) {
    lines.push(project.description)
    lines.push('')
  }

  for (const segment of project.transcript) {
    const start = formatTime(segment.startMs)
    const end = formatTime(segment.endMs)
    const speaker = segment.speaker ? `${segment.speaker}: ` : ''
    lines.push(`[${start} – ${end}] ${speaker}${segment.text}`)
  }

  return lines.join('\n')
}

export function buildTranscriptMarkdown(project: TranscriptProject): string {
  const lines: string[] = []

  lines.push(`# ${project.title}`)
  lines.push('')

  if (project.description) {
    lines.push(`> ${project.description}`)
    lines.push('')
  }

  lines.push('## Transcript')
  lines.push('')

  for (const segment of project.transcript) {
    const start = formatTime(segment.startMs)
    const end = formatTime(segment.endMs)
    const speaker = segment.speaker ? `**${segment.speaker}** ` : ''
    lines.push(`- \`${start} – ${end}\` ${speaker}${segment.text}`)
  }

  return lines.join('\n')
}

export function buildTranscriptSrt(project: TranscriptProject): string {
  const blocks: string[] = []

  project.transcript.forEach((segment, index) => {
    const start = formatSubtitleTimestamp(segment.startMs, ',')
    const end = formatSubtitleTimestamp(segment.endMs, ',')
    blocks.push(
      [
        String(index + 1),
        `${start} --> ${end}`,
        formatSegmentText(segment),
      ].join('\n'),
    )
  })

  return `${blocks.join('\n\n')}\n`
}

export function buildTranscriptVtt(project: TranscriptProject): string {
  const cues: string[] = ['WEBVTT', '']

  for (const segment of project.transcript) {
    const start = formatSubtitleTimestamp(segment.startMs, '.')
    const end = formatSubtitleTimestamp(segment.endMs, '.')
    cues.push(`${start} --> ${end}`)
    cues.push(formatSegmentText(segment))
    cues.push('')
  }

  return cues.join('\n')
}
