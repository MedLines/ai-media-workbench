import { db } from '@/db/index'
import { mediaProjects, transcriptSegments } from '@/db/schema'
import { eq, count } from 'drizzle-orm'
import { parseJobState } from '@/lib/workbench/parse-job-state'
import type { JobState } from '@/lib/workbench/types'

export interface ProjectStatus {
  jobState: JobState
  transcriptCount: number
  updatedAt: string
}

export async function getProjectStatus(projectId: string): Promise<ProjectStatus | null> {
  const [project] = await db
    .select({
      jobState: mediaProjects.jobState,
      updatedAt: mediaProjects.updatedAt,
    })
    .from(mediaProjects)
    .where(eq(mediaProjects.id, projectId))

  if (!project) return null

  const [segmentRow] = await db
    .select({ count: count() })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.projectId, projectId))

  return {
    jobState: parseJobState(project.jobState),
    transcriptCount: segmentRow.count,
    updatedAt: project.updatedAt.toISOString(),
  }
}