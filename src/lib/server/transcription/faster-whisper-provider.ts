import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'
import type { TranscriptionProvider, TranscriptionInput, TranscriptionOutcome } from './types'
import { cleanTranscriptionSegments, parseWhisperSegmentMeta } from './clean-transcription-segments'

const execFileAsync = promisify(execFile)

const FASTER_WHISPER_COMMAND = process.env.FASTER_WHISPER_COMMAND ?? 'python3'
const FASTER_WHISPER_MODEL = process.env.FASTER_WHISPER_MODEL ?? 'small'
const FASTER_WHISPER_DEVICE = process.env.FASTER_WHISPER_DEVICE ?? 'auto'
const FASTER_WHISPER_COMPUTE_TYPE = process.env.FASTER_WHISPER_COMPUTE_TYPE ?? 'auto'

const MAX_BUFFER_MB = 50
const MAX_BUFFER_BYTES = MAX_BUFFER_MB * 1024 * 1024

interface FasterWhisperJsonSegment {
  start: number
  end: number
  text: string
  no_speech_prob?: number
  avg_logprob?: number
  compression_ratio?: number
}

interface FasterWhisperJsonOutput {
  segments: FasterWhisperJsonSegment[]
}

export const fasterWhisperProvider: TranscriptionProvider = {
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

    const runnerPath = path.resolve(process.cwd(), 'scripts', 'transcribe-faster-whisper.py')
    if (!fs.existsSync(runnerPath)) {
      return {
        success: false,
        error: `faster-whisper runner not found: ${runnerPath}`,
      }
    }

    const args = [
      runnerPath,
      '--input', mediaPath,
      '--model', FASTER_WHISPER_MODEL,
      '--device', FASTER_WHISPER_DEVICE,
      '--compute-type', FASTER_WHISPER_COMPUTE_TYPE,
    ]

    let stdout: string
    let stderr: string
    try {
      const result = await execFileAsync(FASTER_WHISPER_COMMAND, args, {
        maxBuffer: MAX_BUFFER_BYTES,
        timeout: 20 * 60 * 1000,
      })
      stdout = result.stdout
      stderr = result.stderr
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err)
      const installHint = 'Install prerequisites: pip install faster-whisper'
      const commandHint = `Set FASTER_WHISPER_COMMAND if needed (current: ${FASTER_WHISPER_COMMAND}).`
      return {
        success: false,
        error: `faster-whisper command failed: ${errMsg}. ${installHint}. ${commandHint}`,
      }
    }

    const payload = parseJsonFromStdout(stdout)
    if (!payload) {
      const detail = stderr ? ` stderr: ${stderr.slice(0, 500)}` : ''
      return {
        success: false,
        error: `faster-whisper runner did not return valid JSON.${detail} stdout: ${stdout.slice(0, 500)}`,
      }
    }

    const parsed = payload as FasterWhisperJsonOutput
    if (!Array.isArray(parsed.segments)) {
      return {
        success: false,
        error: `faster-whisper output has no segments array. Keys: ${Object.keys(payload as Record<string, unknown>).join(', ')}`,
      }
    }

    const rawSegments = parsed.segments
      .filter((seg) => typeof seg.text === 'string' && seg.text.trim().length > 0)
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
        error: 'faster-whisper produced no non-empty segments.',
      }
    }

    const { segments } = cleanTranscriptionSegments(rawSegments)

    if (segments.length === 0) {
      return {
        success: false,
        error: 'faster-whisper produced segments but all were cleaned as junk.',
      }
    }

    return { success: true, segments }
  },
}

function parseJsonFromStdout(stdout: string): unknown | null {
  const trimmed = stdout.trim()
  if (!trimmed) {
    return null
  }

  try {
    return JSON.parse(trimmed)
  } catch {
    const lines = trimmed.split('\n').map((line) => line.trim()).filter(Boolean)
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        return JSON.parse(lines[i])
      } catch {
        continue
      }
    }
    return null
  }
}

function resolveMediaPath(mediaPath: string): string | null {
  const dataRoot = path.resolve(process.cwd(), 'data')

  if (path.isAbsolute(mediaPath)) {
    const resolved = path.resolve(mediaPath)
    if (!resolved.startsWith(dataRoot)) {
      return null
    }
    return resolved
  }

  const resolved = path.resolve(process.cwd(), mediaPath)
  if (!resolved.startsWith(dataRoot)) {
    return null
  }
  return resolved
}
