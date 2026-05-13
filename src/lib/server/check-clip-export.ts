import { exportMediaClip, type ExportClipOutcome } from '@/lib/server/export-media-clip'
import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { deleteMediaProject } from '@/db/queries/delete-media-project'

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

  const testProjectId = `proj-clip-${Date.now()}`

  console.log('1. Testing validation: endMs <= startMs...')
  const r1 = await exportMediaClip({ projectId: 'any', startMs: 5000, endMs: 3000 })
  assertError(r1, 'must be greater than', 'endMs <= startMs')
  console.log('   Correctly rejected endMs <= startMs')

  console.log('\n2. Testing validation: negative startMs...')
  const r2 = await exportMediaClip({ projectId: 'any', startMs: -100, endMs: 5000 })
  assertError(r2, 'must be a non-negative', 'negative startMs')
  console.log('   Correctly rejected negative startMs')

  console.log('\n3. Testing validation: NaN startMs...')
  const r3 = await exportMediaClip({ projectId: 'any', startMs: NaN, endMs: 5000 })
  assertError(r3, 'must be', 'NaN startMs')
  console.log('   Correctly rejected NaN startMs')

  console.log('\n4. Testing validation: nonexistent project...')
  const r4 = await exportMediaClip({ projectId: 'proj-nonexistent-99999', startMs: 0, endMs: 5000 })
  assertError(r4, 'not found', 'nonexistent project')
  console.log(`   Correctly returned error: ${(r4 as { success: false; error: string }).error}`)

  console.log('\n5. Testing project with no media...')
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

  console.log('\n6. Adding transcript segments (still no media file)...')
  await replaceProjectTranscriptSegments(testProjectId, [
    { text: 'Test segment.', startMs: 0, endMs: 5000, speaker: 'Host' },
  ])
  console.log('   Added 1 segment')

  const r6 = await exportMediaClip({ projectId: testProjectId, startMs: 0, endMs: 5000 })
  assertError(r6, 'no media', 'project with no media after segments')
  console.log(`   Correctly returned error: ${(r6 as { success: false; error: string }).error}`)

  console.log('\n7. Testing clip export on demo project (may not have local media)...')
  const r7 = await exportMediaClip({ projectId: 'proj-demo-01', startMs: 0, endMs: 5000 })
  if (r7.success) {
    console.log('   ffmpeg available — clip export succeeded')
    console.log(`   Output file: ${r7.fileName}`)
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

  console.log('\n8. Testing valid range shape (startMs=0, endMs=1)...')
  const r8 = await exportMediaClip({ projectId: testProjectId, startMs: 0, endMs: 1 })
  assertError(r8, 'no media', 'valid range shape but no media')
  console.log('   Range validation passes for startMs=0, endMs=1')

  console.log('\n9. Testing endMs == startMs (zero duration)...')
  const r9 = await exportMediaClip({ projectId: 'any', startMs: 5000, endMs: 5000 })
  assertError(r9, 'must be greater than', 'endMs == startMs')
  console.log('   Correctly rejected endMs == startMs')

  console.log('\n10. Cleaning up...')
  await deleteMediaProject(testProjectId)
  console.log('   Deleted test project')

  console.log('\nAll clip export checks passed.')
}

check().catch((err) => {
  console.error('Clip export check failed:', err)
  process.exit(1)
})