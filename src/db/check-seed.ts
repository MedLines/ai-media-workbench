import { applyMigrations } from '@/db/migrate'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { createMediaProject, updateMediaProjectJobState } from '@/db/queries/update-media-project'
import { db } from '@/db/index'
import { mediaProjects } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { sampleProject } from '@/data/sample-project'

applyMigrations()

async function check() {
  const project = await getMediaProjectById('proj-demo-01')

  if (!project) {
    console.error('Project proj-demo-01 not found')
    process.exit(1)
  }

  console.log('Project found:', project.title)
  console.log('Transcript segment count:', project.transcript.length)
  console.log('Extracted item count:', project.extractedItems.length)
  console.log('Q&A message count:', project.qaMessages.length)
  console.log('Chapter count:', project.chapters.length)

  console.log('Audio URL:', project.audioUrl ?? '(none)')
  console.log('Video URL:', project.videoUrl ?? '(none)')
  console.log('Thumbnail URL:', project.thumbnailUrl ?? '(none)')

  const first = project.transcript[0]
  if (first) {
    console.log('First segment:', first.id, '-', first.text.slice(0, 60) + '...')
  }

  const firstItem = project.extractedItems[0]
  if (firstItem) {
    console.log('First extracted item:', firstItem.id, '-', firstItem.title, '- status:', firstItem.reviewStatus)
  }

  const allPending = project.extractedItems.every((item) => item.reviewStatus === 'pending')
  if (!allPending) {
    console.error('Expected all extracted items to have reviewStatus "pending"')
    process.exit(1)
  }

  const firstMsg = project.qaMessages[0]
  if (firstMsg) {
    console.log('First Q&A message:', firstMsg.id, '-', firstMsg.role)
  }

  const firstChapter = project.chapters[0]
  if (firstChapter) {
    console.log('First chapter:', firstChapter.id, '-', firstChapter.title)
  }

  console.log('Job state:', project.jobState.status, 'progress:', project.jobState.progress)

  if (project.transcript.length !== sampleProject.transcript.length) {
    console.error(
      `Expected ${sampleProject.transcript.length} segments, got ${project.transcript.length}`,
    )
    process.exit(1)
  }

  if (project.extractedItems.length !== sampleProject.extractedItems.length) {
    console.error(
      `Expected ${sampleProject.extractedItems.length} extracted items, got ${project.extractedItems.length}`,
    )
    process.exit(1)
  }

  if (project.qaMessages.length !== sampleProject.qaMessages.length) {
    console.error(
      `Expected ${sampleProject.qaMessages.length} Q&A messages, got ${project.qaMessages.length}`,
    )
    process.exit(1)
  }

  if (project.chapters.length !== sampleProject.chapters.length) {
    console.error(
      `Expected ${sampleProject.chapters.length} chapters, got ${project.chapters.length}`,
    )
    process.exit(1)
  }

  // Test mutation helpers with a temporary project
  console.log('\n--- Mutation helper tests ---')

  const testId = 'proj-test-mutation'

  const created = await createMediaProject({
    id: testId,
    title: 'Mutation Test Project',
    description: 'Temporary project for testing mutations',
    mediaPath: '/test/audio.mp3',
    durationMs: 5000,
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log('Created project:', created.id, '- jobState:', created.jobState)

  const afterUpload = await updateMediaProjectJobState(testId, { status: 'uploading', progress: 50 })
  console.log('After upload update:', afterUpload?.id, '- jobState:', afterUpload?.jobState)

  const afterComplete = await updateMediaProjectJobState(testId, { status: 'completed', progress: 100 })
  console.log('After complete update:', afterComplete?.id, '- jobState:', afterComplete?.jobState)

  const afterError = await updateMediaProjectJobState(testId, { status: 'error', error: 'test error', progress: 30 })
  console.log('After error update:', afterError?.id, '- jobState:', afterError?.jobState)

  // Verify the updates via read query
  const reloaded = await getMediaProjectById(testId)
  if (!reloaded) {
    console.error('Failed to reload test project after mutations')
    process.exit(1)
  }
  if (reloaded.jobState.status !== 'error' || reloaded.jobState.error !== 'test error') {
    console.error('Job state mismatch after mutations:', reloaded.jobState)
    process.exit(1)
  }
  console.log('Reloaded project job state verified:', reloaded.jobState.status, reloaded.jobState.error)

  // Clean up
  await db.delete(mediaProjects).where(eq(mediaProjects.id, testId))
  console.log('Deleted test project:', testId)
}

check().catch((err) => {
  console.error('Check failed:', err)
  process.exit(1)
})