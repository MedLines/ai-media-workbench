import { applyMigrations } from '@/db/migrate'
import { getMediaProjectById } from '@/db/queries/get-media-project'

applyMigrations()

async function check() {
  const project = await getMediaProjectById('proj-demo-01')

  if (!project) {
    console.error('Project proj-demo-01 not found')
    process.exit(1)
  }

  console.log('Project found:', project.title)
  console.log('Transcript segment count:', project.transcript.length)

  const first = project.transcript[0]
  if (first) {
    console.log('First segment:', first.id, '-', first.text.slice(0, 60) + '...')
  }

  if (project.transcript.length !== 40) {
    console.error(
      `Expected 40 segments, got ${project.transcript.length}`,
    )
    process.exit(1)
  }
}

check().catch((err) => {
  console.error('Check failed:', err)
  process.exit(1)
})