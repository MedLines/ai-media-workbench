import { db } from '@/db/index'
import { mediaProjects, transcriptSegments, extractedItems, chapters } from '@/db/schema'
import { eq, count } from 'drizzle-orm'
import { parseJobState } from '@/lib/workbench/parse-job-state'
import type { JobState } from '@/lib/workbench/types'

export interface ProjectStatus {
  jobState: JobState
  transcriptCount: number
  extractedItemCount: number
  chapterCount: number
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

  const [itemRow] = await db
    .select({ count: count() })
    .from(extractedItems)
    .where(eq(extractedItems.projectId, projectId))

  const [chapterRow] = await db
    .select({ count: count() })
    .from(chapters)
    .where(eq(chapters.projectId, projectId))

  return {
    jobState: parseJobState(project.jobState),
    transcriptCount: segmentRow.count,
    extractedItemCount: itemRow.count,
    chapterCount: chapterRow.count,
    updatedAt: project.updatedAt.toISOString(),
  }
}