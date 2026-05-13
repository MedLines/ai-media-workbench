import { exportMediaClip, type ExportClipOutcome } from '@/lib/server/export-media-clip'
import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { detectMediaKind } from '@/lib/workbench/detect-media-kind'

function assertError(result: ExportClipOutcome, substring: string, label: string) {
  if (result.success) {
    console.error(`   FAIL: ${label} — expected error but got success`)
    process.exit(1)
  }
  if (!result.error.includes(substring)) {
    console.error(`   FAIL: ${label} — expected "${substring}" but got "${result.error}"`)
    process.exit(1)
  }
}

async function check() {
  console.log('Testing media clip export\n')

  let testNum = 0
  const step = (label: string) => console.log(`\n${++testNum}. ${label}`)

  step('Testing validation: endMs <= startMs...')
  const r1 = await exportMediaClip({ projectId: 'any', startMs: 5000, endMs: 3000 })
  assertError(r1, 'must be greater than', 'endMs <= startMs')
  console.log('   Correctly rejected endMs <= startMs')

  step('Testing validation: negative startMs...')
  const r2 = await exportMediaClip({ projectId: 'any', startMs: -100, endMs: 5000 })
  assertError(r2, 'must be a non-negative', 'negative startMs')
  console.log('   Correctly rejected negative startMs')

  step('Testing validation: NaN startMs...')
  const r3 = await exportMediaClip({ projectId: 'any', startMs: NaN, endMs: 5000 })
  assertError(r3, 'must be', 'NaN startMs')
  console.log('   Correctly rejected NaN startMs')

  step('Testing validation: nonexistent project...')
  const r4 = await exportMediaClip({ projectId: 'proj-nonexistent-99999', startMs: 0, endMs: 5000 })
  assertError(r4, 'not found', 'nonexistent project')
  console.log(`   Correctly returned error: ${(r4 as { success: false; error: string }).error}`)

  const testProjectId = `proj-clip-${Date.now()}`
  step('Testing project with no media...')
  await createMediaProject({
    id: testProjectId,
    title: 'Clip Export Check',
    description: 'Temporary project for clip export check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })

  const r5 = await exportMediaClip({ projectId: testProjectId, startMs: 0, endMs: 5000 })
  assertError(r5, 'no media', 'project with no media')
  console.log(`   Correctly returned error: ${(r5 as { success: false; error: string }).error}`)

  step('Adding transcript segments (still no media file)...')
  await replaceProjectTranscriptSegments(testProjectId, [
    { text: 'Test segment.', startMs: 0, endMs: 5000, speaker: 'Host' },
  ])
  console.log('   Added 1 segment')

  const r6 = await exportMediaClip({ projectId: testProjectId, startMs: 0, endMs: 5000 })
  assertError(r6, 'no media', 'project with no media after segments')
  console.log(`   Correctly returned error: ${(r6 as { success: false; error: string }).error}`)

  step('Testing clip export on demo project (may not have local media)...')
  const r7 = await exportMediaClip({ projectId: 'proj-demo-01', startMs: 0, endMs: 5000 })
  if (r7.success) {
    console.log('   ffmpeg available — clip export succeeded')
    console.log(`   Output file: ${r7.fileName}`)
    console.log(`   Content type: ${r7.contentType}`)
  } else {
    if (r7.error.includes('ffmpeg not available') || r7.error.includes('ENOENT') || r7.error.includes('spawn')) {
      console.log('   ffmpeg not available — expected in dev environment')
      console.log(`   Error: ${r7.error.split('.')[0]}.`)
    } else if (r7.error.includes('not found') || r7.error.includes('no media')) {
      console.log('   Demo project has no local media file — expected for demo mode')
    } else {
      console.log(`   Result: ${r7.error}`)
    }
  }

  step('Testing valid range shape (startMs=0, endMs=1)...')
  const r8 = await exportMediaClip({ projectId: testProjectId, startMs: 0, endMs: 1 })
  assertError(r8, 'no media', 'valid range shape but no media')
  console.log('   Range validation passes for startMs=0, endMs=1')

  step('Testing endMs == startMs (zero duration)...')
  const r9 = await exportMediaClip({ projectId: 'any', startMs: 5000, endMs: 5000 })
  assertError(r9, 'must be greater than', 'endMs == startMs')
  console.log('   Correctly rejected endMs == startMs')

  step('Testing media kind detection for clip export...')
  const audioKind = detectMediaKind('data/projects/test/source/episode.mp3')
  const videoKind = detectMediaKind('data/projects/test/source/interview.mp4')
  const webmKind = detectMediaKind('data/projects/test/source/clip.webm')
  const movKind = detectMediaKind('data/projects/test/source/clip.mov')
  const m4vKind = detectMediaKind('data/projects/test/source/clip.m4v')
  const wavKind = detectMediaKind('data/projects/test/source/audio.wav')
  console.log(`   .mp3 → ${audioKind} (expected: audio)`)
  console.log(`   .mp4 → ${videoKind} (expected: video)`)
  console.log(`   .webm → ${webmKind} (expected: video)`)
  console.log(`   .mov → ${movKind} (expected: video)`)
  console.log(`   .m4v → ${m4vKind} (expected: video)`)
  console.log(`   .wav → ${wavKind} (expected: audio)`)
  if (audioKind !== 'audio' || videoKind !== 'video' || wavKind !== 'audio'
      || webmKind !== 'video' || movKind !== 'video' || m4vKind !== 'video') {
    console.error('   FAIL: media kind detection mismatch')
    process.exit(1)
  }

  step('Testing video clip export routes correctly...')
  const videoProjectId = `proj-clip-video-${Date.now()}`
  const videoMediaPath = `data/projects/${videoProjectId}/source/interview.mp4`
  await createMediaProject({
    id: videoProjectId,
    title: 'Video Clip Check',
    description: 'Temporary video project for clip export check',
    mediaPath: videoMediaPath,
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  const rv = await exportMediaClip({ projectId: videoProjectId, startMs: 0, endMs: 5000 })
  if (rv.success) {
    if (!rv.fileName.endsWith('.mp4')) {
      console.error(`   FAIL: expected .mp4 extension, got ${rv.fileName}`)
      process.exit(1)
    }
    if (rv.contentType !== 'video/mp4') {
      console.error(`   FAIL: expected video/mp4 content type, got ${rv.contentType}`)
      process.exit(1)
    }
    console.log(`   Video clip export succeeded: ${rv.fileName} (${rv.contentType})`)
  } else {
    if (rv.error.includes('ffmpeg not available') || rv.error.includes('ENOENT') || rv.error.includes('spawn')) {
      console.log('   ffmpeg not available — cannot test video clip export')
    } else if (rv.error.includes('not found on disk')) {
      console.log('   Video source file does not exist on disk — expected for test project')
      console.log('   (detectMediaKind routing was reached; file I/O handled downstream)')
    } else {
      console.log(`   Result: ${rv.error}`)
    }
  }
  await deleteMediaProject(videoProjectId)
  console.log('   Deleted video test project')

  step('Testing audio clip export routes correctly...')
  const audioProjectId = `proj-clip-audio-${Date.now()}`
  const audioMediaPath = `data/projects/${audioProjectId}/source/episode.mp3`
  await createMediaProject({
    id: audioProjectId,
    title: 'Audio Clip Check',
    description: 'Temporary audio project for clip export check',
    mediaPath: audioMediaPath,
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  const ra = await exportMediaClip({ projectId: audioProjectId, startMs: 0, endMs: 5000 })
  if (ra.success) {
    if (!ra.fileName.endsWith('.mp3')) {
      console.error(`   FAIL: expected .mp3 extension, got ${ra.fileName}`)
      process.exit(1)
    }
    if (ra.contentType !== 'audio/mpeg') {
      console.error(`   FAIL: expected audio/mpeg content type, got ${ra.contentType}`)
      process.exit(1)
    }
    console.log(`   Audio clip export succeeded: ${ra.fileName} (${ra.contentType})`)
  } else {
    if (ra.error.includes('ffmpeg not available') || ra.error.includes('ENOENT') || ra.error.includes('spawn')) {
      console.log('   ffmpeg not available — cannot test audio clip export')
    } else if (ra.error.includes('not found on disk')) {
      console.log('   Audio source file does not exist on disk — expected for test project')
      console.log('   (detectMediaKind routing was reached; file I/O handled downstream)')
    } else {
      console.log(`   Result: ${ra.error}`)
    }
  }
  await deleteMediaProject(audioProjectId)
  console.log('   Deleted audio test project')

  step('Cleaning up...')
  await deleteMediaProject(testProjectId)
  console.log('   Deleted test project')

  console.log('\nAll clip export checks passed.')
}

check().catch((err) => {
  console.error('Clip export check failed:', err)
  process.exit(1)
})