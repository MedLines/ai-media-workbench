import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import fs from 'node:fs'
import path from 'node:path'
import { getMediaProjectById } from '@/db/queries/media-projects'

const CONTENT_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.mov': 'video/quicktime',
}

const DATA_DIR = path.join(process.cwd(), 'data')

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  const project = await getMediaProjectById(projectId)
  if (!project || !project.audioUrl) {
    return new NextResponse('Not found', { status: 404 })
  }

  const filePath = path.join(process.cwd(), project.audioUrl)
  const resolved = path.resolve(filePath)
  if (!resolved.startsWith(path.resolve(DATA_DIR))) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  if (!fs.existsSync(resolved)) {
    return new NextResponse('Not found', { status: 404 })
  }

  const stat = fs.statSync(resolved)
  const ext = path.extname(resolved).toLowerCase()
  const contentType = CONTENT_TYPES[ext] ?? 'application/octet-stream'

  const fileSize = stat.size
  const rangeHeader = _request.headers.get('range')

  if (rangeHeader) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader)
    if (!match) {
      return new NextResponse('Invalid range', { status: 400 })
    }

    const start = match[1] ? parseInt(match[1], 10) : 0
    const end = match[2] ? parseInt(match[2], 10) : fileSize - 1
    const clampedEnd = Math.min(end, fileSize - 1)
    const chunkSize = clampedEnd - start + 1

    const buffer = Buffer.alloc(chunkSize)
    const fd = fs.openSync(resolved, 'r')
    fs.readSync(fd, buffer, 0, chunkSize, start)
    fs.closeSync(fd)

    return new NextResponse(buffer, {
      status: 206,
      headers: {
        'Content-Range': `bytes ${start}-${clampedEnd}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(chunkSize),
        'Content-Type': contentType,
      },
    })
  }

  const buffer = fs.readFileSync(resolved)
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Length': String(fileSize),
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
    },
  })
}