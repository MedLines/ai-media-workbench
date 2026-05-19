import { db } from '@/db/index'
import { mediaProjects, transcriptSegments, extractedItems, qaMessages, chapters } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import type {
  TranscriptSegment,
  ExtractedItem,
  SourceCitation,
  QaMessage,
  AssistantQaContent,
  Chapter,
  ReviewStatus,
  WaveformData,
} from '@/lib/workbench/types'
import { parseJobState } from '@/lib/workbench/parse-job-state'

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

  const items = await db
    .select()
    .from(extractedItems)
    .where(eq(extractedItems.projectId, projectId))
    .orderBy(asc(extractedItems.position))

  const messages = await db
    .select()
    .from(qaMessages)
    .where(eq(qaMessages.projectId, projectId))
    .orderBy(asc(qaMessages.position))

  const chaptersRows = await db
    .select()
    .from(chapters)
    .where(eq(chapters.projectId, projectId))
    .orderBy(asc(chapters.position))

  const jobState = parseJobState(project.jobState)

  const transcript: TranscriptSegment[] = segments.map((seg) => ({
    id: seg.id,
    speaker: seg.speaker ?? undefined,
    text: seg.text,
    startMs: seg.startMs,
    endMs: seg.endMs,
  }))

  const extractedItemsList: ExtractedItem[] = items.map((item) => {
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
      reviewStatus: item.reviewStatus as ReviewStatus,
    }
  })

  const qaMessagesList: QaMessage[] = messages.map((msg) => {
    let parsedContent: AssistantQaContent = ''
    try {
      parsedContent = JSON.parse(msg.contentJson) as AssistantQaContent
    } catch {}

    if (msg.role === 'user') {
      return {
        id: msg.id,
        role: 'user' as const,
        content: typeof parsedContent === 'string' ? parsedContent : '',
        timestamp: msg.timestamp,
      }
    }

    return {
      id: msg.id,
      role: 'assistant' as const,
      content: parsedContent,
      timestamp: msg.timestamp,
    }
  })

  const chaptersList: Chapter[] = chaptersRows.map((ch) => ({
    id: ch.id,
    title: ch.title,
    summary: ch.summary,
    startMs: ch.startMs,
    endMs: ch.endMs,
  }))

  const updatedAt = project.updatedAt
  const hasStaleContent =
    (items.length > 0 && items.some((item) => item.createdAt < updatedAt)) ||
    (chaptersList.length > 0 && chaptersRows.some((ch) => ch.createdAt < updatedAt)) ||
    (qaMessagesList.length > 0 && messages.some((msg) => msg.createdAt < updatedAt))

  const latestExtractedItemCreatedAt = items.length > 0
    ? items.reduce((max, item) => item.createdAt > max ? item.createdAt : max, items[0].createdAt)
    : null

  const latestChapterCreatedAt = chaptersRows.length > 0
    ? chaptersRows.reduce((max, ch) => ch.createdAt > max ? ch.createdAt : max, chaptersRows[0].createdAt)
    : null

  let waveform: WaveformData | undefined
  try {
    if (project.waveformPeaksJson && project.waveformDurationMs && project.waveformDurationMs > 0) {
      const peaks = JSON.parse(project.waveformPeaksJson)
      if (Array.isArray(peaks) && peaks.length > 0) {
        waveform = { peaks, durationMs: project.waveformDurationMs }
      }
    }
  } catch {}

  return {
    id: project.id,
    title: project.title,
    description: project.description,
    audioUrl: project.mediaPath ?? undefined,
    videoUrl: project.videoPath ?? undefined,
    thumbnailUrl: project.thumbnailPath ?? undefined,
    durationMs: project.durationMs,
    runtimeMode: project.runtimeMode,
    jobState,
    transcript,
    extractedItems: extractedItemsList,
    qaMessages: qaMessagesList,
    chapters: chaptersList,
    hasStaleContent,
    latestExtractedItemCreatedAt,
    latestChapterCreatedAt,
    waveform,
  }
}