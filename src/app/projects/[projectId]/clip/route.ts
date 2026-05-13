import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import fs from 'node:fs'
import { exportMediaClip } from '@/lib/server/export-media-clip'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  const startMsParam = request.nextUrl.searchParams.get('startMs')
  const endMsParam = request.nextUrl.searchParams.get('endMs')

  if (!startMsParam || !endMsParam) {
    return new NextResponse('Missing startMs or endMs query parameter', { status: 400 })
  }

  const startMs = Number(startMsParam)
  const endMs = Number(endMsParam)

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return new NextResponse('startMs and endMs must be finite numbers', { status: 400 })
  }

  const result = await exportMediaClip({ projectId, startMs, endMs })

  if (!result.success) {
    const status = result.error.includes('not available') ? 503
      : result.error.includes('not found') ? 404
      : result.error.includes('must be') ? 400
      : 500
    return new NextResponse(result.error, { status })
  }

  const stat = fs.statSync(result.filePath)
  const buffer = fs.readFileSync(result.filePath)

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': result.contentType,
      'Content-Length': String(stat.size),
      'Content-Disposition': `attachment; filename="${result.fileName}"`,
    },
  })
}