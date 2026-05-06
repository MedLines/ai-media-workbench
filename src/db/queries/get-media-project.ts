import { db } from '@/db/index'
import { mediaProjects, transcriptSegments } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import type { JobState, TranscriptSegment } from '@/lib/workbench/types'

export async function getMediaProjectById(projectId: string) {
  const [project] = await db
    .select()
    .from(mediaProjects)
    .where(eq(mediaProjects.id, projectId))

  if (!project) return null

  const segments = await db
    .select()
    .from(transcriptSegments)
    .where(eq(transcriptSegments.projectId, projectId))
    .orderBy(asc(transcriptSegments.position))

  let jobState: JobState
  try {
    jobState = JSON.parse(project.jobState) as JobState
  } catch {
    jobState = { status: 'idle' }
  }

  const transcript: TranscriptSegment[] = segments.map((seg) => ({
    id: seg.id,
    speaker: seg.speaker ?? undefined,
    text: seg.text,
    startMs: seg.startMs,
    endMs: seg.endMs,
  }))

  return {
    id: project.id,
    title: project.title,
    description: project.description,
    audioUrl: project.mediaPath ?? undefined,
    durationMs: project.durationMs,
    runtimeMode: project.runtimeMode,
    jobState,
    transcript,
  }
}