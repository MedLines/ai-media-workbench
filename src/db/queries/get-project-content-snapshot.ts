import { db } from '@/db/index'
import { mediaProjects, extractedItems, chapters } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import type { Chapter, ExtractedItem, SourceCitation } from '@/lib/workbench/types'

export interface ProjectContentSnapshot {
  chapters: Chapter[]
  extractedItems: ExtractedItem[]
}

export async function getProjectContentSnapshot(
  projectId: string,
): Promise<ProjectContentSnapshot | null> {
  const [project] = await db
    .select({ id: mediaProjects.id })
    .from(mediaProjects)
    .where(eq(mediaProjects.id, projectId))

  if (!project) return null

  const [chapterRows, itemRows] = await Promise.all([
    db
      .select()
      .from(chapters)
      .where(eq(chapters.projectId, projectId))
      .orderBy(asc(chapters.position)),
    db
      .select()
      .from(extractedItems)
      .where(eq(extractedItems.projectId, projectId))
      .orderBy(asc(extractedItems.position)),
  ])

  return {
    chapters: chapterRows.map((ch) => ({
      id: ch.id,
      title: ch.title,
      summary: ch.summary,
      startMs: ch.startMs,
      endMs: ch.endMs,
    })),
    extractedItems: itemRows.map((item) => {
      let citations: SourceCitation = { ranges: [] }
      try {
        citations = JSON.parse(item.citationsJson) as SourceCitation
      } catch {}

      return {
        id: item.id,
        type: item.type as ExtractedItem['type'],
        title: item.title,
        content: item.content,
        citations,
        timestamp: item.timestamp,
        reviewStatus: item.reviewStatus as ExtractedItem['reviewStatus'],
      }
    }),
  }
}
