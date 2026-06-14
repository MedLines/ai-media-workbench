import { db } from '@/db/index'
import { mediaProjects, transcriptSegments, extractedItems, qaMessages, chapters } from '@/db/schema'
import { desc, eq, sql } from 'drizzle-orm'
import { parseJobState } from '@/lib/workbench/parse-job-state'

export interface ProjectSummary {
  id: string
  title: string
  description: string
  runtimeMode: 'demo' | 'local'
  jobState: { status: string; progress: number; error?: string }
  durationMs: number
  hasMedia: boolean
  transcriptCount: number
  extractedItemCount: number
  qaMessageCount: number
  chapterCount: number
  createdAt: Date | null
  updatedAt: Date | null
}

export function shouldIncludeInUserProjectList(runtimeMode: ProjectSummary['runtimeMode']): boolean {
  return runtimeMode === 'local'
}

export async function listMediaProjects(): Promise<ProjectSummary[]> {
  const projects = await db
    .select()
    .from(mediaProjects)
    .where(eq(mediaProjects.runtimeMode, 'local'))
    .orderBy(desc(mediaProjects.updatedAt))

  const counts = await Promise.all(
    projects.map(async (project) => {
      const [transcript] = await db
        .select({ count: sql<number>`count(*)` })
        .from(transcriptSegments)
        .where(eq(transcriptSegments.projectId, project.id))

      const [extracted] = await db
        .select({ count: sql<number>`count(*)` })
        .from(extractedItems)
        .where(eq(extractedItems.projectId, project.id))

      const [qa] = await db
        .select({ count: sql<number>`count(*)` })
        .from(qaMessages)
        .where(eq(qaMessages.projectId, project.id))

      const [chap] = await db
        .select({ count: sql<number>`count(*)` })
        .from(chapters)
        .where(eq(chapters.projectId, project.id))

      return {
        id: project.id,
        title: project.title,
        description: project.description,
        runtimeMode: project.runtimeMode,
        jobState: parseJobState(project.jobState),
        durationMs: project.durationMs,
        hasMedia: project.mediaPath !== null,
        transcriptCount: transcript.count,
        extractedItemCount: extracted.count,
        qaMessageCount: qa.count,
        chapterCount: chap.count,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      }
    }),
  )

  return counts
}