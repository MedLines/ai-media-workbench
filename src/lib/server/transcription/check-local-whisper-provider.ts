import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'

const execFileAsync = promisify(execFile)

loadDotEnvLocal()

function loadDotEnvLocal() {
  const envLocalPath = path.resolve(process.cwd(), '.env.local')
  if (!fs.existsSync(envLocalPath)) {
    return
  }

  const content = fs.readFileSync(envLocalPath, 'utf-8')
  const lines = content.split(/\r?\n/)

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) {
      continue
    }

    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed
    const eqIndex = normalized.indexOf('=')
    if (eqIndex <= 0) {
      continue
    }

    const key = normalized.slice(0, eqIndex).trim()
    const rawValue = normalized.slice(eqIndex + 1).trim()
    if (!key) {
      continue
    }

    if (process.env[key] !== undefined) {
      continue
    }

    const value = parseEnvValue(rawValue)
    process.env[key] = value
  }
}

function parseEnvValue(rawValue: string): string {
  const value = rawValue.trim()
  if (
    (value.startsWith('"') && value.endsWith('"'))
    || (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1)
  }

  const hashIndex = value.indexOf(' #')
  if (hashIndex >= 0) {
    return value.slice(0, hashIndex).trim()
  }

  return value
}

async function check() {
  console.log('Testing transcription provider\n')

  const { resolveTranscriptionProvider } = await import('@/lib/server/config/provider-config')
  const configStatus = resolveTranscriptionProvider()

  const providerName = process.env.TRANSCRIPTION_PROVIDER ?? 'mock'
  const whisperCommand = process.env.WHISPER_COMMAND ?? 'whisper'
  const whisperModel = process.env.WHISPER_MODEL ?? 'base'
  const fasterCommand = process.env.FASTER_WHISPER_COMMAND ?? 'python3'
  const fasterModel = process.env.FASTER_WHISPER_MODEL ?? 'small'
  const fasterDevice = process.env.FASTER_WHISPER_DEVICE ?? 'auto'
  const fasterComputeType = process.env.FASTER_WHISPER_COMPUTE_TYPE ?? 'auto'
  const testMediaPath = process.env.TRANSCRIPTION_TEST_MEDIA_PATH ?? ''

  const { getTranscriptionProvider } = await import('./get-transcription-provider')
  const { mockTranscriptionProvider } = await import('./mock-transcription-provider')
  const { localWhisperProvider } = await import('./local-whisper-provider')
  const { fasterWhisperProvider } = await import('./faster-whisper-provider')

  console.log('1. Configuration:')
  console.log(`   requested=${configStatus.requested} resolved=${configStatus.resolved}`)
  for (const warning of configStatus.warnings) {
    console.log(`   warning: ${warning}`)
  }
  console.log(`   TRANSCRIPTION_PROVIDER:        ${providerName}`)
  console.log(`   WHISPER_COMMAND:               ${whisperCommand}`)
  console.log(`   WHISPER_MODEL:                 ${whisperModel}`)
  console.log(`   FASTER_WHISPER_COMMAND:        ${fasterCommand}`)
  console.log(`   FASTER_WHISPER_MODEL:          ${fasterModel}`)
  console.log(`   FASTER_WHISPER_DEVICE:         ${fasterDevice}`)
  console.log(`   FASTER_WHISPER_COMPUTE_TYPE:   ${fasterComputeType}`)
  console.log(`   TRANSCRIPTION_TEST_MEDIA_PATH: ${testMediaPath || '(not set)'}`)

  const provider = getTranscriptionProvider()
  const effectiveName = provider === fasterWhisperProvider
    ? 'faster-whisper'
    : provider === localWhisperProvider
      ? 'local-whisper'
      : provider === mockTranscriptionProvider
        ? 'mock'
        : 'unknown'
  console.log(`   Effective provider:            ${effectiveName}`)

  if (effectiveName === 'local-whisper') {
    console.log('\n2. Checking if Whisper CLI is available...')
    try {
      await execFileAsync(whisperCommand, ['--help'], { timeout: 10000 })
      console.log('   Whisper CLI found.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log(`   Whisper CLI not available: ${msg}`)
      console.log('\n   To use the local Whisper provider:')
      console.log('   - Install: pip install openai-whisper')
      console.log('   - Or set WHISPER_COMMAND to your whisper binary path')
      console.log('   - Example: WHISPER_COMMAND=/usr/local/bin/whisper pnpm transcription:check')
      console.log('\n   Skipping transcription test. Provider is correctly wired but cannot run without the CLI.')
      process.exit(0)
    }
  }

  if (effectiveName === 'faster-whisper') {
    console.log('\n2. Checking faster-whisper prerequisites...')
    const runnerPath = path.resolve(process.cwd(), 'scripts', 'transcribe-faster-whisper.py')
    if (!fs.existsSync(runnerPath)) {
      console.log(`   Runner script missing: ${runnerPath}`)
      console.log('   Add scripts/transcribe-faster-whisper.py and retry.')
      process.exit(1)
    }

    try {
      await execFileAsync(fasterCommand, ['--version'], { timeout: 10000 })
      await execFileAsync(fasterCommand, ['-c', 'import faster_whisper'], { timeout: 10000 })
      console.log('   Python and faster-whisper are available.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log(`   faster-whisper prerequisites missing: ${msg}`)
      console.log('\n   To use the faster-whisper provider:')
      console.log('   - Install Python 3 and faster-whisper: pip install faster-whisper')
      console.log('   - Set FASTER_WHISPER_COMMAND if needed (e.g. python, python3, venv python)')
      console.log('   - Optional: set FASTER_WHISPER_MODEL, FASTER_WHISPER_DEVICE, FASTER_WHISPER_COMPUTE_TYPE')
      console.log('\n   Skipping transcription test. Provider is correctly wired but cannot run without prerequisites.')
      process.exit(0)
    }
  }

  let mediaPath: string
  let cleanupDir: string | null = null

  if (testMediaPath) {
    console.log('\n3. Using TRANSCRIPTION_TEST_MEDIA_PATH...')
    console.log(`   Path: ${testMediaPath}`)
    const absolutePath = path.resolve(process.cwd(), testMediaPath)

    if (!fs.existsSync(absolutePath)) {
      console.error(`   FAIL: File does not exist: ${absolutePath}`)
      console.error('   Set TRANSCRIPTION_TEST_MEDIA_PATH to a valid audio file path.')
      process.exit(1)
    }

    console.log(`   Resolved: ${absolutePath}`)
    mediaPath = testMediaPath
  } else {
    console.log('\n3. TRANSCRIPTION_TEST_MEDIA_PATH not set. Creating a placeholder file...')
    console.log('   WARNING: This file is not valid audio. Transcription will likely fail.')
    console.log('   To test with real audio, set TRANSCRIPTION_TEST_MEDIA_PATH.')
    console.log('   Example: TRANSCRIPTION_TEST_MEDIA_PATH=data/transcription-test/test.mp3 pnpm transcription:check')

    const testDir = path.join(process.cwd(), 'data', 'projects', 'whisper-check-test', 'source')
    const testFilePath = path.join(testDir, 'test-audio.mp3')

    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true })
    }

    fs.writeFileSync(testFilePath, Buffer.from('not real audio'))
    mediaPath = path.join('data', 'projects', 'whisper-check-test', 'source', 'test-audio.mp3')
    cleanupDir = path.join(process.cwd(), 'data', 'projects', 'whisper-check-test')

    console.log(`   Placeholder: ${testFilePath}`)
  }

  console.log(`\n4. Running ${effectiveName}.transcribe()...`)
  const result = await provider.transcribe({
    projectId: 'whisper-check-test',
    mediaPath,
  })

  if (!result.success) {
    console.error(`   FAIL: Transcription failed: ${result.error}`)
    if (!testMediaPath) {
      console.error('   (This is expected with a placeholder file. Use TRANSCRIPTION_TEST_MEDIA_PATH for real audio.)')
    }
    if (cleanupDir) {
      fs.rmSync(cleanupDir, { recursive: true, force: true })
    }
    process.exit(1)
  }

  console.log('   Transcription succeeded!')
  console.log(`   Segment count: ${result.segments.length}`)

  if (result.segments.length === 0) {
    console.error('   FAIL: Transcription returned zero segments.')
    if (cleanupDir) {
      fs.rmSync(cleanupDir, { recursive: true, force: true })
    }
    process.exit(1)
  }

  for (const seg of result.segments.slice(0, 5)) {
    if (!seg.text || typeof seg.startMs !== 'number' || typeof seg.endMs !== 'number') {
      console.error(`   FAIL: Segment missing required fields: ${JSON.stringify(seg)}`)
      if (cleanupDir) {
        fs.rmSync(cleanupDir, { recursive: true, force: true })
      }
      process.exit(1)
    }
    const speaker = seg.speaker ? ` [${seg.speaker}]` : ''
    console.log(`     ${seg.startMs}-${seg.endMs}ms${speaker}: ${seg.text}`)
  }

  if (cleanupDir) {
    console.log('\n5. Cleaning up placeholder file...')
    fs.rmSync(cleanupDir, { recursive: true, force: true })
    console.log('   Cleaned up.')
  } else {
    console.log('\n5. No cleanup needed (using provided media file).')
  }

  console.log('\nTranscription provider check passed.')
}

check().catch((err) => {
  console.error('Transcription provider check failed:', err)
  process.exit(1)
})
