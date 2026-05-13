import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { appendProjectQaExchange } from '@/db/queries/update-qa-messages'
import { clearProjectQaHistory, countProjectQaMessages } from '@/db/queries/clear-qa-messages'
import type { SourceRange } from '@/lib/workbench/types'

async function check() {
  console.log('Testing clear Q&A history\n')

  console.log('1. Creating temp local project...')
  const projectId = `proj-qa-clear-${Date.now()}`
  await createMediaProject({
    id: projectId,
    title: 'Q&A Clear Check',
    description: 'Temporary project for Q&A clear check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log(`   Created: ${projectId}`)

  console.log('\n2. Adding transcript segments...')
  const segmentResult = await replaceProjectTranscriptSegments(projectId, [
    { text: 'The quick brown fox jumps over the lazy dog.', startMs: 0, endMs: 5000, speaker: 'Announcer' },
    { text: 'Artificial intelligence has changed how we think about creativity.', startMs: 5000, endMs: 12000, speaker: 'Host' },
    { text: 'The debate about machine creativity continues.', startMs: 12000, endMs: 20000, speaker: 'Guest' },
  ])
  console.log(`   Inserted ${segmentResult.insertedCount} segments`)

  console.log('\n3. Appending Q&A exchange...')
  const citations: SourceRange[] = [
    {
      segmentId: 'seg-fox-02',
      startMs: 5000,
      endMs: 12000,
      text: 'Artificial intelligence has changed how we think about creativity.',
    },
  ]
  await appendProjectQaExchange(projectId, {
    question: 'What does the transcript say about creativity?',
    answer: 'The host discusses how artificial intelligence has changed thinking about creativity.',
    citations,
  })

  const countBefore = await countProjectQaMessages(projectId)
  console.log(`   Q&A messages before clear: ${countBefore}`)
  if (countBefore !== 2) {
    console.error(`   FAIL: Expected 2 messages before clear, got ${countBefore}`)
    process.exit(1)
  }

  console.log('\n4. Clearing Q&A history...')
  const clearResult = await clearProjectQaHistory(projectId)
  console.log(`   Deleted ${clearResult.deletedCount} messages`)
  if (clearResult.deletedCount !== 2) {
    console.error(`   FAIL: Expected to delete 2 messages, got ${clearResult.deletedCount}`)
    process.exit(1)
  }

  console.log('\n5. Verifying Q&A messages are gone...')
  const countAfter = await countProjectQaMessages(projectId)
  console.log(`   Q&A messages after clear: ${countAfter}`)
  if (countAfter !== 0) {
    console.error(`   FAIL: Expected 0 messages after clear, got ${countAfter}`)
    process.exit(1)
  }

  const projectAfter = await getMediaProjectById(projectId)
  if (!projectAfter) {
    console.error('   FAIL: Project not found after clear')
    process.exit(1)
  }
  if (projectAfter.qaMessages.length !== 0) {
    console.error(`   FAIL: Expected 0 qaMessages on project, got ${projectAfter.qaMessages.length}`)
    process.exit(1)
  }
  console.log('   Q&A messages on project: 0 — OK')

  console.log('\n6. Verifying transcript segments still exist...')
  if (projectAfter.transcript.length !== 3) {
    console.error(`   FAIL: Expected 3 segments, got ${projectAfter.transcript.length}`)
    process.exit(1)
  }
  console.log(`   Transcript segments: ${projectAfter.transcript.length} — OK`)

  console.log('\n7. Verifying project row still exists...')
  console.log(`   Project title: "${projectAfter.title}" — OK`)

  console.log('\n8. Clearing already-empty Q&A history (no-op)...')
  const secondClear = await clearProjectQaHistory(projectId)
  if (secondClear.deletedCount !== 0) {
    console.error(`   FAIL: Expected 0 deleted on second clear, got ${secondClear.deletedCount}`)
    process.exit(1)
  }
  console.log(`   Second clear deleted: ${secondClear.deletedCount} — OK`)

  console.log('\n9. Appending a new exchange after clear...')
  await appendProjectQaExchange(projectId, {
    question: 'New question after clear?',
    answer: 'New answer after clear.',
    citations: [],
  })
  const countAfterReAdd = await countProjectQaMessages(projectId)
  if (countAfterReAdd !== 2) {
    console.error(`   FAIL: Expected 2 messages after re-adding, got ${countAfterReAdd}`)
    process.exit(1)
  }
  console.log(`   Q&A messages after re-adding: ${countAfterReAdd} — OK`)

  const projectAfterReAdd = await getMediaProjectById(projectId)
  if (projectAfterReAdd!.qaMessages[0].role !== 'user') {
    console.error('   FAIL: First message should be user')
    process.exit(1)
  }
  if (projectAfterReAdd!.qaMessages[0].content !== 'New question after clear?') {
    console.error(`   FAIL: User question mismatch: "${projectAfterReAdd!.qaMessages[0].content}"`)
    process.exit(1)
  }
  console.log('   New exchange round-trip: OK')

  console.log('\n10. Cleaning up...')
  await deleteMediaProject(projectId)
  console.log('   Deleted test project')

  console.log('\nAll clear Q&A history checks passed.')
}

check().catch((err) => {
  console.error('Clear Q&A history check failed:', err)
  process.exit(1)
})