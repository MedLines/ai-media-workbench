import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { formatTime } from '@/lib/workbench/format-time'

const VALID_FORMATS = ['txt', 'md'] as const
type TranscriptFormat = (typeof VALID_FORMATS)[number]

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80)
}

interface TranscriptProject {
  title: string
  description: string
  transcript: { startMs: number; endMs: number; speaker?: string; text: string }[]
}

function buildTranscriptText(project: TranscriptProject): string {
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

function buildTranscriptMarkdown(project: TranscriptProject): string {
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

const FORMAT_CONFIG: Record<TranscriptFormat, { contentType: string; build: (p: TranscriptProject) => string }> = {
  txt: { contentType: 'text/plain; charset=utf-8', build: buildTranscriptText },
  md: { contentType: 'text/markdown; charset=utf-8', build: buildTranscriptMarkdown },
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  const formatParam = request.nextUrl.searchParams.get('format') ?? 'txt'
  if (!VALID_FORMATS.includes(formatParam as TranscriptFormat)) {
    return new NextResponse(`Invalid format: "${formatParam}". Valid formats: txt, md`, { status: 400 })
  }
  const format = formatParam as TranscriptFormat

  const project = await getMediaProjectById(projectId)
  if (!project) {
    return new NextResponse('Not found', { status: 404 })
  }

  if (project.transcript.length === 0) {
    return new NextResponse('No transcript available', { status: 404 })
  }

  const config = FORMAT_CONFIG[format]
  const content = config.build(project)
  const ext = format === 'md' ? 'md' : 'txt'
  const filename = `${sanitizeFilename(project.title)}-transcript.${ext}`

  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': config.contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}