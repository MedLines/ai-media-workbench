import { db, sqlite } from '@/db/index'
import { mediaProjects, transcriptSegments } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { updateSegmentFts } from './fts-sync'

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

  const finalText = trimmed
  const finalSpeaker = input.speaker !== undefined ? (input.speaker?.trim() || null) : undefined

  const updateAll = sqlite.transaction(() => {
    const result = db
      .update(transcriptSegments)
      .set(setFields)
      .where(and(eq(transcriptSegments.id, segmentId), eq(transcriptSegments.projectId, projectId)))
      .run()

    if (result.changes === 0) {
      throw new Error('Segment not found')
    }

    if (finalSpeaker !== undefined) {
      updateSegmentFts(segmentId, projectId, finalText, finalSpeaker)
    } else {
      const row = db
        .select({ speaker: transcriptSegments.speaker })
        .from(transcriptSegments)
        .where(eq(transcriptSegments.id, segmentId))
        .get()
      updateSegmentFts(segmentId, projectId, finalText, row?.speaker ?? null)
    }

    db.update(mediaProjects)
      .set({ updatedAt: new Date() })
      .where(eq(mediaProjects.id, projectId))
      .run()
  })

  updateAll()

  return { success: true, segmentId }
}
