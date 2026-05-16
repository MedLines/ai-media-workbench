import { sqlite } from '@/db/index'

export function rebuildProjectFts(
  projectId: string,
  segments: Array<{ id: string; text: string; speaker: string | null }>,
): void {
  sqlite.prepare("DELETE FROM transcript_segments_fts WHERE project_id = ?").run(projectId)

  const insertStmt = sqlite.prepare(
    'INSERT INTO transcript_segments_fts(segment_id, project_id, text, speaker) VALUES(?, ?, ?, ?)',
  )
  for (const seg of segments) {
    insertStmt.run(seg.id, projectId, seg.text, seg.speaker ?? '')
  }
}

export function updateSegmentFts(
  segmentId: string,
  projectId: string,
  text: string,
  speaker: string | null,
): void {
  sqlite.prepare("DELETE FROM transcript_segments_fts WHERE segment_id = ?").run(segmentId)

  sqlite
    .prepare('INSERT INTO transcript_segments_fts(segment_id, project_id, text, speaker) VALUES(?, ?, ?, ?)')
    .run(segmentId, projectId, text, speaker ?? '')
}

export function deleteProjectFts(projectId: string): void {
  sqlite.prepare("DELETE FROM transcript_segments_fts WHERE project_id = ?").run(projectId)
}