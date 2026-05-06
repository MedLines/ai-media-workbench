import { db } from './index'
import { applyMigrations } from './migrate'
import { mediaProjects, transcriptSegments } from './schema'
import { eq } from 'drizzle-orm'
import { sampleProject } from '../data/sample-project'

applyMigrations()

async function seed() {
  const project = sampleProject

  await db
    .delete(transcriptSegments)
    .where(eq(transcriptSegments.projectId, project.id))
  await db.delete(mediaProjects).where(eq(mediaProjects.id, project.id))

  await db.insert(mediaProjects).values({
    id: project.id,
    title: project.title,
    description: project.description,
    mediaPath: project.audioUrl,
    durationMs: project.durationMs,
    runtimeMode: 'demo',
    jobState: JSON.stringify(project.jobState),
  })

  await db.insert(transcriptSegments).values(
    project.transcript.map((seg, index) => ({
      id: seg.id,
      projectId: project.id,
      speaker: seg.speaker ?? null,
      text: seg.text,
      startMs: seg.startMs,
      endMs: seg.endMs,
      position: index,
    })),
  )

  console.log(
    `Seeded project ${project.id} with ${project.transcript.length} segments`,
  )
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})