import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { formatTime } from '@/lib/workbench/format-time'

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

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  const project = await getMediaProjectById(projectId)
  if (!project) {
    return new NextResponse('Not found', { status: 404 })
  }

  if (project.transcript.length === 0) {
    return new NextResponse('No transcript available', { status: 404 })
  }

  const text = buildTranscriptText(project)
  const filename = `${sanitizeFilename(project.title)}-transcript.txt`

  return new NextResponse(text, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}