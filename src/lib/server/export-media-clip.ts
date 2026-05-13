import path from 'node:path'
import fs from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { detectMediaKind } from '@/lib/workbench/detect-media-kind'

const execFileAsync = promisify(execFile)

const DATA_DIR = path.join(process.cwd(), 'data')
const CLIPS_DIR = path.join(DATA_DIR, 'clips')

function sanitizeForFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80)
}

function getFfmpegCommand(): string {
  return process.env.FFMPEG_COMMAND ?? 'ffmpeg'
}

export interface ExportClipInput {
  projectId: string
  startMs: number
  endMs: number
}

export interface ExportClipResult {
  success: true
  filePath: string
  fileName: string
  contentType: string
}

export interface ExportClipError {
  success: false
  error: string
}

export type ExportClipOutcome = ExportClipResult | ExportClipError

function isValidMs(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && value >= 0
}

export async function exportMediaClip(input: ExportClipInput): Promise<ExportClipOutcome> {
  const { projectId, startMs, endMs } = input

  if (!isValidMs(startMs)) {
    return { success: false, error: 'startMs must be a non-negative finite number' }
  }

  if (!isValidMs(endMs)) {
    return { success: false, error: 'endMs must be a non-negative finite number' }
  }

  if (endMs <= startMs) {
    return { success: false, error: 'endMs must be greater than startMs' }
  }

  const project = await getMediaProjectById(projectId)
  if (!project) {
    return { success: false, error: 'Project not found' }
  }

  if (!project.audioUrl) {
    return { success: false, error: 'Project has no media file' }
  }

  const sourcePath = path.join(process.cwd(), project.audioUrl)
  const resolvedSource = path.resolve(sourcePath)
  if (!resolvedSource.startsWith(path.resolve(DATA_DIR))) {
    return { success: false, error: 'Invalid media path' }
  }

  if (!fs.existsSync(resolvedSource)) {
    return { success: false, error: 'Media file not found on disk' }
  }

  const mediaKind = detectMediaKind(project.audioUrl)
  const isVideo = mediaKind === 'video'

  const startSec = (startMs / 1000).toFixed(3)
  const durationSec = ((endMs - startMs) / 1000).toFixed(3)

  const baseName = sanitizeForFilename(project.title) || 'clip'
  const ext = isVideo ? 'mp4' : 'mp3'
  const fileName = `${baseName}-${formatClipTime(startMs)}-${formatClipTime(endMs)}.${ext}`
  fs.mkdirSync(CLIPS_DIR, { recursive: true })
  const outputPath = path.join(CLIPS_DIR, fileName)
  const resolvedOutput = path.resolve(outputPath)
  if (!resolvedOutput.startsWith(path.resolve(CLIPS_DIR))) {
    return { success: false, error: 'Invalid output path' }
  }

  const ffmpeg = getFfmpegCommand()
  const ffmpegArgs = isVideo
    ? ['-y', '-ss', startSec, '-i', resolvedSource, '-t', durationSec, '-c:v', 'libx264', '-c:a', 'aac', '-movflags', '+faststart', resolvedOutput]
    : ['-y', '-ss', startSec, '-i', resolvedSource, '-t', durationSec, '-vn', '-acodec', 'libmp3lame', '-q:a', '5', resolvedOutput]

  try {
    await execFileAsync(ffmpeg, ffmpegArgs, { timeout: 120_000 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes('ENOENT') || message.includes('not found') || message.includes('spawn')) {
      return { success: false, error: `ffmpeg not available. Install ffmpeg or set FFMPEG_COMMAND. Details: ${message}` }
    }
    return { success: false, error: `ffmpeg failed: ${message}` }
  }

  if (!fs.existsSync(resolvedOutput)) {
    return { success: false, error: 'ffmpeg did not produce output file' }
  }

  return {
    success: true,
    filePath: resolvedOutput,
    fileName,
    contentType: isVideo ? 'video/mp4' : 'audio/mpeg',
  }
}

function formatClipTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${String(min).padStart(2, '0')}${String(sec).padStart(2, '0')}`
}