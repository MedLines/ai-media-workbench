import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getMediaProjectById } from '@/db/queries/media-projects'
import {
  buildTranscriptMarkdown,
  buildTranscriptSrt,
  buildTranscriptText,
  buildTranscriptVtt,
  type TranscriptProject,
} from './transcript-formats'

const VALID_FORMATS = ['txt', 'md', 'srt', 'vtt'] as const
type TranscriptFormat = (typeof VALID_FORMATS)[number]

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80)
}

const FORMAT_CONFIG: Record<
  TranscriptFormat,
  { contentType: string; ext: string; build: (p: TranscriptProject) => string }
> = {
  txt: { contentType: 'text/plain; charset=utf-8', ext: 'txt', build: buildTranscriptText },
  md: { contentType: 'text/markdown; charset=utf-8', ext: 'md', build: buildTranscriptMarkdown },
  srt: { contentType: 'application/x-subrip; charset=utf-8', ext: 'srt', build: buildTranscriptSrt },
  vtt: { contentType: 'text/vtt; charset=utf-8', ext: 'vtt', build: buildTranscriptVtt },
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  const formatParam = request.nextUrl.searchParams.get('format') ?? 'txt'
  if (!VALID_FORMATS.includes(formatParam as TranscriptFormat)) {
    return new NextResponse(
      `Invalid format: "${formatParam}". Valid formats: ${VALID_FORMATS.join(', ')}`,
      { status: 400 },
    )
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
  const filename = `${sanitizeFilename(project.title)}-transcript.${config.ext}`

  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': config.contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
