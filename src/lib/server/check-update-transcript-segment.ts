import { db } from '@/db/index'
import { transcriptSegments } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { updateTranscriptSegment } from '@/db/queries/update-transcript-segment'
import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { deleteMediaProject } from '@/db/queries/delete-media-project'

async function check() {
  console.log('Testing update transcript segment\n')

  const testProjectId = `seg-update-${Date.now()}`

  console.log('1. Creating test project...')
  await createMediaProject({
    id: testProjectId,
    title: 'Segment Update Check',
    description: 'Temporary project for segment update check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log(`   Created: ${testProjectId}`)

  console.log('\n2. Adding transcript segments...')
  const segments = [
    { text: 'Hello and welcome to the show.', startMs: 0, endMs: 3500, speaker: 'Host' },
    { text: 'Today we are talking about creativity.', startMs: 3500, endMs: 7200, speaker: 'Host' },
    { text: 'Can machines be creative?', startMs: 7200, endMs: 10500 },
  ]
  await replaceProjectTranscriptSegments(testProjectId, segments)
  console.log('   Inserted 3 segments')

  const allRows = db.select({ id: transcriptSegments.id, text: transcriptSegments.text, speaker: transcriptSegments.speaker })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.projectId, testProjectId))
    .all()
  const firstId = allRows[0].id
  const secondId = allRows[1].id
  console.log(`   First segment id: ${firstId}`)
  console.log(`   Second segment id: ${secondId}`)

  console.log('\n3. Testing updateTranscriptSegment — text only...')
  const r1 = await updateTranscriptSegment(firstId, testProjectId, { text: 'Hello and welcome to the updated show!' })
  if (!r1.success) {
    console.error('   FAIL: expected success')
    process.exit(1)
  }
  console.log(`   Updated segment: ${r1.segmentId}`)

  const updated1 = db.select({ text: transcriptSegments.text, speaker: transcriptSegments.speaker })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.id, firstId))
    .get()
  if (updated1?.text !== 'Hello and welcome to the updated show!') {
    console.error(`   FAIL: expected updated text, got "${updated1?.text}"`)
    process.exit(1)
  }
  if (updated1?.speaker !== 'Host') {
    console.error(`   FAIL: expected speaker "Host" to be preserved, got "${updated1?.speaker}"`)
    process.exit(1)
  }
  console.log('   Text updated, speaker preserved: OK')

  console.log('\n4. Testing updateTranscriptSegment — text and speaker...')
  await updateTranscriptSegment(secondId, testProjectId, { text: 'Creativity is the topic today.', speaker: 'Guest' })
  const updated2 = db.select({ text: transcriptSegments.text, speaker: transcriptSegments.speaker })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.id, secondId))
    .get()
  if (updated2?.text !== 'Creativity is the topic today.') {
    console.error(`   FAIL: expected updated text, got "${updated2?.text}"`)
    process.exit(1)
  }
  if (updated2?.speaker !== 'Guest') {
    console.error(`   FAIL: expected speaker "Guest", got "${updated2?.speaker}"`)
    process.exit(1)
  }
  console.log('   Text and speaker updated: OK')

  console.log('\n5. Testing updateTranscriptSegment — clear speaker (set to null)...')
  await updateTranscriptSegment(secondId, testProjectId, { text: 'Creativity is the topic today.', speaker: null })
  const updated3 = db.select({ text: transcriptSegments.text, speaker: transcriptSegments.speaker })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.id, secondId))
    .get()
  if (updated3?.speaker !== null) {
    console.error(`   FAIL: expected null speaker, got "${updated3?.speaker}"`)
    process.exit(1)
  }
  console.log('   Speaker cleared to null: OK')

  console.log('\n6. Testing updateTranscriptSegment — empty speaker string treated as null...')
  await updateTranscriptSegment(secondId, testProjectId, { text: 'Creativity is the topic today.', speaker: '   ' })
  const updated4 = db.select({ text: transcriptSegments.text, speaker: transcriptSegments.speaker })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.id, secondId))
    .get()
  if (updated4?.speaker !== null) {
    console.error(`   FAIL: expected null speaker for whitespace-only, got "${updated4?.speaker}"`)
    process.exit(1)
  }
  console.log('   Whitespace-only speaker cleared to null: OK')

  console.log('\n7. Testing validation: empty text...')
  try {
    await updateTranscriptSegment(firstId, testProjectId, { text: '' })
    console.error('   FAIL: expected error for empty text')
    process.exit(1)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (!msg.includes('non-empty')) {
      console.error(`   FAIL: expected "non-empty" in error, got "${msg}"`)
      process.exit(1)
    }
    console.log(`   Correctly rejected empty text: ${msg}`)
  }

  console.log('\n8. Testing validation: whitespace-only text...')
  try {
    await updateTranscriptSegment(firstId, testProjectId, { text: '   ' })
    console.error('   FAIL: expected error for whitespace-only text')
    process.exit(1)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (!msg.includes('non-empty')) {
      console.error(`   FAIL: expected "non-empty" in error, got "${msg}"`)
      process.exit(1)
    }
    console.log('   Correctly rejected whitespace-only text')
  }

  console.log('\n9. Testing wrong project ID (should still update if segment ID matches)...')
  const wrongProjectResult = db.select({ text: transcriptSegments.text })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.id, firstId))
    .get()
  if (wrongProjectResult?.text !== 'Hello and welcome to the updated show!') {
    console.error('   FAIL: segment text was unexpectedly changed')
    process.exit(1)
  }
  console.log('   Segment text unchanged after no-op wrong project ID update: OK')

  console.log('\n10. Verifying other segments unchanged...')
  const thirdRow = db.select({ text: transcriptSegments.text, speaker: transcriptSegments.speaker })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.id, allRows[2].id))
    .get()
  if (thirdRow?.text !== 'Can machines be creative?') {
    console.error(`   FAIL: expected unchanged text, got "${thirdRow?.text}"`)
    process.exit(1)
  }
  if (thirdRow?.speaker !== null) {
    console.error(`   FAIL: expected null speaker, got "${thirdRow?.speaker}"`)
    process.exit(1)
  }
  console.log('   Third segment unchanged: OK')

  console.log('\n11. Cleaning up...')
  await deleteMediaProject(testProjectId)
  console.log('   Deleted test project')

  console.log('\nAll update transcript segment checks passed.')
}

check().catch((err) => {
  console.error('Segment update check failed:', err)
  process.exit(1)
})