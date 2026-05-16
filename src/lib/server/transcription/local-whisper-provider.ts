import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { TranscriptionProvider, TranscriptionInput, TranscriptionOutcome } from './types'
import { cleanTranscriptionSegments, parseWhisperSegmentMeta } from './clean-transcription-segments'

const execFileAsync = promisify(execFile)

const WHISPER_COMMAND = process.env.WHISPER_COMMAND ?? 'whisper'
const WHISPER_MODEL = process.env.WHISPER_MODEL ?? 'base'

const MAX_BUFFER_MB = 50
const MAX_BUFFER_BYTES = MAX_BUFFER_MB * 1024 * 1024

interface WhisperJsonSegment {
  id: number
  start: number
  end: number
  text: string
  no_speech_prob?: number
  avg_logprob?: number
  compression_ratio?: number
}

interface WhisperJsonOutput {
  text: string
  segments: WhisperJsonSegment[]
}

export const localWhisperProvider: TranscriptionProvider = {
  async transcribe(input: TranscriptionInput): Promise<TranscriptionOutcome> {
    const mediaPath = resolveMediaPath(input.mediaPath)
    if (!mediaPath) {
      return {
        success: false,
        error: `Cannot resolve media path: "${input.mediaPath}". Path must reside under the project data directory.`,
      }
    }

    if (!fs.existsSync(mediaPath)) {
      return {
        success: false,
        error: `Media file not found: ${mediaPath}`,
      }
    }

    const command = WHISPER_COMMAND
    const args = buildWhisperArgs(mediaPath, WHISPER_MODEL)

    let stdout: string
    let stderr: string
    try {
      const result = await execFileAsync(command, args, {
        maxBuffer: MAX_BUFFER_BYTES,
        timeout: 10 * 60 * 1000,
      })
      stdout = result.stdout
      stderr = result.stderr
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? `Whisper command failed: ${err.message}`
          : `Whisper command failed: ${String(err)}`
      return { success: false, error: message }
    }

    const jsonOutput = findWhisperJsonOutput(mediaPath)
    if (!jsonOutput) {
      const detail = stderr ? ` stderr: ${stderr.slice(0, 500)}` : ''
      return {
        success: false,
        error: `Whisper did not produce a JSON output file.${detail} stdout: ${stdout.slice(0, 300)}`,
      }
    }

    let parsed: WhisperJsonOutput
    try {
      const raw = fs.readFileSync(jsonOutput, 'utf-8')
      parsed = JSON.parse(raw) as WhisperJsonOutput
    } catch (err) {
      return {
        success: false,
        error: `Failed to parse Whisper JSON output: ${err instanceof Error ? err.message : String(err)}`,
      }
    }

    if (!parsed.segments || !Array.isArray(parsed.segments)) {
      return {
        success: false,
        error: `Whisper output has no segments array. Keys: ${Object.keys(parsed).join(', ')}`,
      }
    }

    const rawSegments = parsed.segments
      .filter((seg) => seg.text && seg.text.trim().length > 0)
      .map((seg) => {
        const meta = parseWhisperSegmentMeta(seg as unknown as Record<string, unknown>)
        return {
          text: seg.text.trim(),
          startMs: Math.round(seg.start * 1000),
          endMs: Math.round(seg.end * 1000),
          ...meta,
        }
      })

    if (rawSegments.length === 0) {
      return {
        success: false,
        error: 'Whisper produced no non-empty segments.',
      }
    }

    const { segments } = cleanTranscriptionSegments(rawSegments)

    if (segments.length === 0) {
      return {
        success: false,
        error: 'Whisper produced segments but all were cleaned as junk.',
      }
    }

    return { success: true, segments }
  },
}

function resolveMediaPath(mediaPath: string): string | null {
  if (path.isAbsolute(mediaPath)) {
    const resolved = path.resolve(mediaPath)
    if (!resolved.startsWith(path.resolve(process.cwd(), 'data'))) {
      return null
    }
    return resolved
  }
  return path.resolve(process.cwd(), mediaPath)
}

function buildWhisperArgs(mediaPath: string, model: string): string[] {
  return [
    mediaPath,
    '--output_format', 'json',
    '--output_dir', os.tmpdir(),
    '--model', model,
  ]
}

function findWhisperJsonOutput(mediaPath: string): string | null {
  const baseName = path.basename(mediaPath, path.extname(mediaPath))
  const candidatePath = path.join(os.tmpdir(), `${baseName}.json`)

  if (fs.existsSync(candidatePath)) {
    return candidatePath
  }

  const entries = fs.readdirSync(os.tmpdir())
  const matching = entries
    .filter((e) => e.startsWith(baseName) && e.endsWith('.json'))
    .sort()

  if (matching.length > 0) {
    return path.join(os.tmpdir(), matching[matching.length - 1])
  }

  return null
}