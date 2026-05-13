import { db } from '@/db/index'
import { mediaProjects, transcriptSegments } from '@/db/schema'
import { eq, and } from 'drizzle-orm'

export interface UpdateTranscriptSegmentInput {
  text: string
  speaker?: string | null
}

export interface UpdateTranscriptSegmentResult {
  success: true
  segmentId: string
}

export async function updateTranscriptSegment(
  segmentId: string,
  projectId: string,
  input: UpdateTranscriptSegmentInput,
): Promise<UpdateTranscriptSegmentResult> {
  if (!input.text || typeof input.text !== 'string' || input.text.trim().length === 0) {
    throw new Error('text must be a non-empty string')
  }

  const trimmed = input.text.trim()
  const setFields: Record<string, unknown> = { text: trimmed }

  if (input.speaker !== undefined) {
    setFields.speaker = input.speaker?.trim() || null
  }

  await db
    .update(transcriptSegments)
    .set(setFields)
    .where(and(eq(transcriptSegments.id, segmentId), eq(transcriptSegments.projectId, projectId)))

  await db
    .update(mediaProjects)
    .set({ updatedAt: new Date() })
    .where(eq(mediaProjects.id, projectId))

  return { success: true, segmentId }
}