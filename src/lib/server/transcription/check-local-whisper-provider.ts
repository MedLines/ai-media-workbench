import { localWhisperProvider } from './local-whisper-provider'
import fs from 'node:fs'
import path from 'node:path'

async function check() {
  console.log('Testing local Whisper transcription provider\n')

  const whisperCommand = process.env.WHISPER_COMMAND ?? 'whisper'
  const whisperModel = process.env.WHISPER_MODEL ?? 'base'
  const testMediaPath = process.env.TRANSCRIPTION_TEST_MEDIA_PATH ?? ''

  console.log('1. Configuration:')
  console.log(`   WHISPER_COMMAND:             ${whisperCommand}`)
  console.log(`   WHISPER_MODEL:               ${whisperModel}`)
  console.log(`   TRANSCRIPTION_TEST_MEDIA_PATH: ${testMediaPath || '(not set)'}`)

  console.log('\n2. Checking if Whisper CLI is available...')
  try {
    const { execFile } = await import('node:child_process')
    const { promisify } = await import('node:util')
    const execFileAsync = promisify(execFile)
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

  console.log('\n4. Running localWhisperProvider.transcribe()...')
  const result = await localWhisperProvider.transcribe({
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

  console.log('\nWhisper provider check passed.')
}

check().catch((err) => {
  console.error('Whisper provider check failed:', err)
  process.exit(1)
})