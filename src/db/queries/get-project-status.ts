import { db } from '@/db/index'
import { mediaProjects, transcriptSegments, extractedItems, chapters } from '@/db/schema'
import { eq, count, max } from 'drizzle-orm'
import { parseJobState } from '@/lib/workbench/parse-job-state'
import type { JobState } from '@/lib/workbench/types'

export interface ProjectStatus {
  jobState: JobState
  transcriptCount: number
  extractedItemCount: number
  chapterCount: number
  latestExtractedItemCreatedAt: string | null
  latestChapterCreatedAt: string | null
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
    .select({
      count: count(),
      latestCreatedAt: max(extractedItems.createdAt),
    })
    .from(extractedItems)
    .where(eq(extractedItems.projectId, projectId))

  const [chapterRow] = await db
    .select({
      count: count(),
      latestCreatedAt: max(chapters.createdAt),
    })
    .from(chapters)
    .where(eq(chapters.projectId, projectId))

  return {
    jobState: parseJobState(project.jobState),
    transcriptCount: segmentRow.count,
    extractedItemCount: itemRow.count,
    chapterCount: chapterRow.count,
    latestExtractedItemCreatedAt: itemRow.latestCreatedAt
      ? (itemRow.latestCreatedAt instanceof Date ? itemRow.latestCreatedAt.toISOString() : String(itemRow.latestCreatedAt))
      : null,
    latestChapterCreatedAt: chapterRow.latestCreatedAt
      ? (chapterRow.latestCreatedAt instanceof Date ? chapterRow.latestCreatedAt.toISOString() : String(chapterRow.latestCreatedAt))
      : null,
    updatedAt: project.updatedAt.toISOString(),
  }
}