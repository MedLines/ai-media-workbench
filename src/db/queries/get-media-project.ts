import { db } from '@/db/index'
import { mediaProjects, transcriptSegments, extractedItems, qaMessages } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import type {
  JobState,
  TranscriptSegment,
  ExtractedItem,
  SourceCitation,
  QaMessage,
  AssistantQaContent,
} from '@/lib/workbench/types'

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

  return {
    id: project.id,
    title: project.title,
    description: project.description,
    audioUrl: project.mediaPath ?? undefined,
    durationMs: project.durationMs,
    runtimeMode: project.runtimeMode,
    jobState,
    transcript,
    extractedItems: extractedItemsList,
    qaMessages: qaMessagesList,
  }
}