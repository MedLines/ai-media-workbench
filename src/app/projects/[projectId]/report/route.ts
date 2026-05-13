import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { buildProjectReport } from '@/lib/server/build-project-report'

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80)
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

  const hasContent =
    project.transcript.length > 0 ||
    project.chapters.length > 0 ||
    project.extractedItems.length > 0 ||
    project.qaMessages.length > 0

  if (!hasContent) {
    return new NextResponse('No content available for report', { status: 404 })
  }

  const content = buildProjectReport(project)
  const filename = `${sanitizeFilename(project.title)}-report.md`

  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}