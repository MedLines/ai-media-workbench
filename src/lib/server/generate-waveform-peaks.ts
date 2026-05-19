import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import fs from 'node:fs'

const execFileAsync = promisify(execFile)

const TARGET_PEAKS = 2000

function isVideoFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase()
  return ['.mp4', '.webm', '.mkv', '.avi', '.mov', '.flv', '.wmv', '.m4v'].includes(ext)
}

async function getAudioDuration(filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'quiet',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ], { timeout: 30000 })
    const duration = parseFloat(stdout.trim())
    return Number.isFinite(duration) ? duration : 0
  } catch {
    return 0
  }
}

async function extractRawAudioData(filePath: string, sampleRate: number): Promise<Float32Array> {
  const { stdout } = await execFileAsync('ffmpeg', [
    '-i', filePath,
    '-vn',
    '-ac', '1',
    '-ar', String(sampleRate),
    '-acodec', 'pcm_f32le',
    '-f', 'f32le',
    '-loglevel', 'error',
    'pipe:1',
  ], { timeout: 120000, maxBuffer: 100 * 1024 * 1024, encoding: 'buffer' })

  return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.byteLength / 4)
}

function computePeaks(samples: Float32Array, numPeaks: number): number[][] {
  const channels: number[][] = [[], []]
  const samplesPerPeak = Math.floor(samples.length / numPeaks)

  for (let i = 0; i < numPeaks; i++) {
    const start = i * samplesPerPeak
    const end = Math.min(start + samplesPerPeak, samples.length)
    let min = 0
    let max = 0
    for (let j = start; j < end; j++) {
      const v = samples[j]
      if (v < min) min = v
      if (v > max) max = v
    }
    channels[0].push(max)
    channels[1].push(Math.abs(min))
  }

  return channels
}

export async function generateWaveformPeaks(
  mediaPath: string,
): Promise<{ peaks: number[][]; durationMs: number } | null> {
  const absolutePath = path.isAbsolute(mediaPath) ? mediaPath : path.join(process.cwd(), mediaPath)

  if (!fs.existsSync(absolutePath)) {
    console.error(`[waveform] File not found: ${absolutePath}`)
    return null
  }

  try {
    const durationSec = await getAudioDuration(absolutePath)
    if (durationSec <= 0) {
      console.error(`[waveform] Could not determine duration for: ${absolutePath}`)
      return null
    }

    let filePath = absolutePath
    let tempFile: string | null = null

    if (isVideoFile(absolutePath)) {
      tempFile = path.join(path.dirname(absolutePath), `_waveform_temp_${Date.now()}.wav`)
      await execFileAsync('ffmpeg', [
        '-i', absolutePath,
        '-vn',
        '-ac', '1',
        '-ar', '22050',
        '-acodec', 'pcm_s16le',
        '-y',
        tempFile,
      ], { timeout: 60000 })
      filePath = tempFile
    }

    try {
      const sampleRate = 22050
      const rawSamples = await extractRawAudioData(filePath, sampleRate)

      if (rawSamples.length === 0) {
        console.error(`[waveform] No audio samples extracted from: ${absolutePath}`)
        return null
      }

      const peaks = computePeaks(rawSamples, TARGET_PEAKS)
      const durationMs = Math.round(durationSec * 1000)

      return { peaks, durationMs }
    } finally {
      if (tempFile) {
        try { fs.unlinkSync(tempFile) } catch {}
      }
    }
  } catch (err) {
    console.error(`[waveform] Error generating waveform for ${mediaPath}:`, err instanceof Error ? err.message : err)
    return null
  }
}