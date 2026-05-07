import { applyMigrations } from '@/db/migrate'
import { getMediaProjectById } from '@/db/queries/get-media-project'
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

  if (project.transcript.length !== 40) {
    console.error(
      `Expected 40 segments, got ${project.transcript.length}`,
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
}

check().catch((err) => {
  console.error('Check failed:', err)
  process.exit(1)
})