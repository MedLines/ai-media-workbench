// SPIKE / THROWAWAY — plan 007 vector retrieval spike. Do not import from production code.

import { db, sqlite } from '@/db/index'
import { transcriptSegments } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import { embed, getEmbeddingBackendInfo } from './embed'
import { SPIKE_CORPUS_PROJECT_ID } from './corpus'

export const SPIKE_EMBEDDINGS_TABLE = 'spike_segment_embeddings'

export function ensureSpikeEmbeddingsTable() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS ${SPIKE_EMBEDDINGS_TABLE} (
      segment_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      embedding BLOB NOT NULL
    )
  `)
}

export function dropSpikeEmbeddingsForProject(projectId: string) {
  sqlite.prepare(`DELETE FROM ${SPIKE_EMBEDDINGS_TABLE} WHERE project_id = ?`).run(projectId)
}

export interface BuildIndexResult {
  projectId: string
  segmentCount: number
  dimension: number
  wallTimeMs: number
  backend: string
  model: string
}

export async function buildIndex(projectId: string): Promise<BuildIndexResult> {
  ensureSpikeEmbeddingsTable()
  dropSpikeEmbeddingsForProject(projectId)

  const rows = db
    .select({
      id: transcriptSegments.id,
      text: transcriptSegments.text,
    })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.projectId, projectId))
    .orderBy(asc(transcriptSegments.position))
    .all()

  if (rows.length === 0) {
    throw new Error(`No transcript segments for project ${projectId}`)
  }

  const started = Date.now()
  const vectors = await embed(rows.map((row) => row.text))
  const wallTimeMs = Date.now() - started
  const info = getEmbeddingBackendInfo()

  const insert = sqlite.prepare(
    `INSERT INTO ${SPIKE_EMBEDDINGS_TABLE} (segment_id, project_id, embedding) VALUES (?, ?, ?)`,
  )

  const insertAll = sqlite.transaction(() => {
    for (let i = 0; i < rows.length; i++) {
      const buffer = Buffer.from(new Float32Array(vectors[i]).buffer)
      insert.run(rows[i].id, projectId, buffer)
    }
  })
  insertAll()

  return {
    projectId,
    segmentCount: rows.length,
    dimension: info.dimension,
    wallTimeMs,
    backend: info.backend ?? 'unknown',
    model: info.model,
  }
}
