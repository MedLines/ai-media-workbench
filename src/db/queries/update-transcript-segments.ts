import { db, sqlite } from '@/db/index'
import { transcriptSegments } from '@/db/schema'
import { eq } from 'drizzle-orm'
import crypto from 'node:crypto'
import { rebuildProjectFts } from './fts-sync'

export interface ReplaceTranscriptSegmentInput {
  id?: string
  speaker?: string
  text: string
  startMs: number
  endMs: number
}

export interface ReplaceProjectTranscriptSegmentsResult {
  success: true
  insertedCount: number
}

export async function replaceProjectTranscriptSegments(
  projectId: string,
  segments: ReplaceTranscriptSegmentInput[],
): Promise<ReplaceProjectTranscriptSegmentsResult> {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (!seg.text || typeof seg.text !== 'string') {
      throw new Error(`Segment at index ${i}: text must be a non-empty string`)
    }
    if (typeof seg.startMs !== 'number' || typeof seg.endMs !== 'number') {
      throw new Error(`Segment at index ${i}: startMs and endMs must be numbers`)
    }
    if (seg.endMs < seg.startMs) {
      throw new Error(`Segment at index ${i}: endMs (${seg.endMs}) must be >= startMs (${seg.startMs})`)
    }
  }

  if (segments.length === 0) {
    const clearSegments = sqlite.transaction(() => {
      db.delete(transcriptSegments).where(eq(transcriptSegments.projectId, projectId)).run()
      rebuildProjectFts(projectId, [])
    })
    clearSegments()
    return { success: true, insertedCount: 0 }
  }

  const rows = segments.map((seg, index) => ({
    id: seg.id ?? `seg-${crypto.randomUUID()}`,
    projectId,
    speaker: seg.speaker ?? null,
    text: seg.text,
    startMs: seg.startMs,
    endMs: seg.endMs,
    position: index,
  }))

  const deleteAndInsert = sqlite.transaction(() => {
    db.delete(transcriptSegments).where(eq(transcriptSegments.projectId, projectId)).run()
    db.insert(transcriptSegments).values(rows).run()
    rebuildProjectFts(projectId, rows.map((r) => ({ id: r.id, text: r.text, speaker: r.speaker })))
  })

  deleteAndInsert()

  return { success: true, insertedCount: rows.length }
}