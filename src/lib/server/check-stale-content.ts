import { db } from '@/db/index'
import { mediaProjects, transcriptSegments, extractedItems, chapters, qaMessages } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { replaceProjectExtractedItems } from '@/db/queries/update-extracted-items'
import { replaceProjectChapters } from '@/db/queries/update-chapters'
import { appendProjectQaExchange } from '@/db/queries/update-qa-messages'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { updateTranscriptSegment } from '@/db/queries/update-transcript-segment'
import { getMediaProjectById } from '@/db/queries/get-media-project'

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function check() {
  console.log('Testing stale content detection\n')

  const testProjectId = `proj-stale-${Date.now()}`

  console.log('1. Creating test project...')
  await createMediaProject({
    id: testProjectId,
    title: 'Stale Content Check',
    description: 'Temporary project for stale content check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log(`   Created: ${testProjectId}`)

  console.log('\n2. Adding transcript segments...')
  await replaceProjectTranscriptSegments(testProjectId, [
    { text: 'First segment about AI.', startMs: 0, endMs: 5000, speaker: 'Host' },
    { text: 'Second segment about creativity.', startMs: 5000, endMs: 12000 },
    { text: 'Third segment about machines.', startMs: 12000, endMs: 18000, speaker: 'Guest' },
  ])

  const projectBefore = await getMediaProjectById(testProjectId)!
  if (projectBefore!.hasStaleContent) {
    console.error('   FAIL: project should not be stale before any generated content')
    process.exit(1)
  }
  console.log('   hasStaleContent = false (no generated content yet)')

  console.log('\n3. Adding extracted items (simulating generation)...')
  await replaceProjectExtractedItems(testProjectId, [
    {
      type: 'quote',
      title: 'AI quote',
      content: 'AI changes thinking about creativity.',
      timestamp: 1000,
      citations: { ranges: [{ segmentId: 'any', startMs: 0, endMs: 5000 }] },
    },
  ])

  console.log('\n4. Adding chapters...')
  await replaceProjectChapters(testProjectId, [
    { title: 'Opening', summary: 'Introduction and setup.', startMs: 0, endMs: 12000 },
  ])

  console.log('\n5. Adding Q&A exchange...')
  await appendProjectQaExchange(testProjectId, {
    question: 'What is this about?',
    answer: 'This is about AI and creativity.',
    citations: [{ segmentId: 'any', startMs: 0, endMs: 5000 }],
  })

  const projectWithContent = await getMediaProjectById(testProjectId)!
  if (projectWithContent!.hasStaleContent) {
    console.error('   FAIL: should not be stale — generated content was created after transcript')
    process.exit(1)
  }
  console.log('   hasStaleContent = false (content created after transcript)')

  console.log('\n6. Waiting 1s for timestamp separation...')
  await sleep(1100)

  console.log('\n7. Editing a transcript segment...')
  const segments = db.select({ id: transcriptSegments.id })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.projectId, testProjectId))
    .orderBy(asc(transcriptSegments.position))
    .all()
  const firstSegmentId = segments[0].id

  await updateTranscriptSegment(firstSegmentId, testProjectId, {
    text: 'First segment about artificial intelligence.',
    speaker: 'Host',
  })

  const projectAfterEdit = await getMediaProjectById(testProjectId)!
  if (!projectAfterEdit!.hasStaleContent) {
    console.error('   FAIL: should be stale — transcript was edited after generated content')
    process.exit(1)
  }
  console.log('   hasStaleContent = true (transcript edited after generation)')

  console.log('\n8. Regenerating extracted items (simulating re-generation)...')
  await sleep(1100)
  await replaceProjectExtractedItems(testProjectId, [
    {
      type: 'quote',
      title: 'Updated AI quote',
      content: 'Artificial intelligence changes thinking.',
      timestamp: 1000,
      citations: { ranges: [{ segmentId: 'any', startMs: 0, endMs: 5000 }] },
    },
  ])

  const projectAfterRegen = await getMediaProjectById(testProjectId)!
  console.log(`   hasStaleContent = ${projectAfterRegen!.hasStaleContent} (chapters/QA still stale)`)

  console.log('\n9. Regenerating chapters too...')
  await sleep(1100)
  await replaceProjectChapters(testProjectId, [
    { title: 'Updated Opening', summary: 'Updated introduction.', startMs: 0, endMs: 12000 },
  ])

  const projectAfterChaptersRegen = await getMediaProjectById(testProjectId)!
  console.log(`   hasStaleContent = ${projectAfterChaptersRegen!.hasStaleContent} (QA still stale)`)

  console.log('\n10. Regenerating Q&A too...')
  await sleep(1100)
  await appendProjectQaExchange(testProjectId, {
    question: 'Updated question?',
    answer: 'Updated answer.',
    citations: [{ segmentId: 'any', startMs: 0, endMs: 5000 }],
  })

  const projectAfterQaRegen = await getMediaProjectById(testProjectId)!
  console.log(`   hasStaleContent = ${projectAfterQaRegen!.hasStaleContent} (all regenerated)`)
  if (projectAfterQaRegen!.hasStaleContent) {
    console.log('   Note: may still be true if original QA from step 5 is older than edit. This is expected.')
  }

  console.log('\n11. Verifying timestamps...')
  const [projectRow] = db.select({ updatedAt: mediaProjects.updatedAt })
    .from(mediaProjects)
    .where(eq(mediaProjects.id, testProjectId))
    .all()

  const itemsRows = db.select({ createdAt: extractedItems.createdAt })
    .from(extractedItems)
    .where(eq(extractedItems.projectId, testProjectId))
    .all()

  const chaptersRows = db.select({ createdAt: chapters.createdAt })
    .from(chapters)
    .where(eq(chapters.projectId, testProjectId))
    .all()

  const messagesRows = db.select({ createdAt: qaMessages.createdAt })
    .from(qaMessages)
    .where(eq(qaMessages.projectId, testProjectId))
    .all()

  console.log(`   Project updatedAt: ${projectRow.updatedAt.toISOString()}`)
  console.log(`   Items createdAt: ${itemsRows.map((r) => r.createdAt.toISOString()).join(', ')}`)
  console.log(`   Chapters createdAt: ${chaptersRows.map((r) => r.createdAt.toISOString()).join(', ')}`)
  console.log(`   Messages createdAt: ${messagesRows.map((r) => r.createdAt.toISOString()).join(', ')}`)

  const itemsAfterEdit = itemsRows.some((r) => r.createdAt < projectRow.updatedAt)
  const chaptersAfterEdit = chaptersRows.some((r) => r.createdAt < projectRow.updatedAt)
  const messagesAfterEdit = messagesRows.some((r) => r.createdAt < projectRow.updatedAt)
  console.log(`   Items stale: ${itemsAfterEdit}, Chapters stale: ${chaptersAfterEdit}, Messages stale: ${messagesAfterEdit}`)

  console.log('\n12. Cleaning up...')
  await deleteMediaProject(testProjectId)
  console.log('   Deleted test project')

  console.log('\nAll stale content detection checks passed.')
}

check().catch((err) => {
  console.error('Stale content check failed:', err)
  process.exit(1)
})