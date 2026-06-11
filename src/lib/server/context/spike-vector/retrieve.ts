// SPIKE / THROWAWAY — plan 007 vector retrieval spike. Do not import from production code.

import { sqlite } from '@/db/index'
import type { TranscriptSegment } from '@/lib/workbench/types'
import type { ContextSelection, ContextSelectorOptions } from '@/lib/server/context/types'
import { embed } from './embed'
import { SPIKE_EMBEDDINGS_TABLE } from './build-index'

const CHARS_PER_TOKEN = 4
const MAX_SEGMENTS = 120
const NEIGHBOR_WINDOW = 2
const VECTOR_TOP_K = 12

const STOP_WORDS = new Set([
  'what', 'who', 'where', 'when', 'how', 'why', 'is', 'the', 'a', 'an',
  'does', 'do', 'did', 'was', 'were', 'are', 'can', 'could', 'would',
  'should', 'will', 'shall', 'this', 'that', 'these', 'those', 'about',
  'which', 'tell', 'me', 'you', 'they', 'we', 'it', 'in', 'on', 'at',
  'to', 'for', 'of', 'with', 'by', 'from', 'up', 'out', 'into', 'over',
  'after', 'before', 'between', 'under', 'above', 'and', 'or', 'but',
  'not', 'no', 'if', 'then', 'than', 'so', 'very', 'just', 'also',
  'more', 'most', 'some', 'any', 'all', 'each', 'every', 'both', 'few',
  'many', 'much', 'own', 'other', 'such', 'only', 'same', 'being',
  'been', 'have', 'has', 'had', 'having', 'be', 'am', 'its', 'my',
  'your', 'his', 'her', 'our', 'their', 'she', 'he', 'them', 'us',
])

function extractSearchTerms(question: string): string[] {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
}

function estimateTokens(segments: TranscriptSegment[]): number {
  let totalChars = 0
  for (const seg of segments) {
    totalChars += seg.id.length + 1
    totalChars += String(seg.startMs).length + 1
    totalChars += String(seg.endMs).length + 1
    if (seg.speaker) totalChars += seg.speaker.length + 1
    totalChars += seg.text.length + 1
  }
  return Math.ceil(totalChars / CHARS_PER_TOKEN)
}

function searchFts(projectId: string, terms: string[]): string[] {
  if (terms.length === 0) return []
  const query = terms.map((t) => `"${t}"`).join(' OR ')
  try {
    const rows = sqlite
      .prepare(
        "SELECT segment_id FROM transcript_segments_fts WHERE project_id = ? AND transcript_segments_fts MATCH ? ORDER BY rank",
      )
      .all(projectId, query) as Array<{ segment_id: string }>
    return rows.map((r) => r.segment_id)
  } catch {
    return []
  }
}

function loadEmbeddings(projectId: string): Map<string, Float32Array> {
  const rows = sqlite
    .prepare(`SELECT segment_id, embedding FROM ${SPIKE_EMBEDDINGS_TABLE} WHERE project_id = ?`)
    .all(projectId) as Array<{ segment_id: string; embedding: Buffer }>

  const map = new Map<string, Float32Array>()
  for (const row of rows) {
    map.set(row.segment_id, new Float32Array(row.embedding.buffer, row.embedding.byteOffset, row.embedding.byteLength / 4))
  }
  return map
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb)
  return denom === 0 ? 0 : dot / denom
}

function expandNeighbors(
  segments: TranscriptSegment[],
  centerIds: Iterable<string>,
): TranscriptSegment[] {
  const segById = new Map<string, number>()
  for (let i = 0; i < segments.length; i++) {
    segById.set(segments[i].id, i)
  }

  const selectedIndices = new Set<number>()
  for (const id of centerIds) {
    const index = segById.get(id)
    if (index === undefined) continue
    const start = Math.max(0, index - NEIGHBOR_WINDOW)
    const end = Math.min(segments.length - 1, index + NEIGHBOR_WINDOW)
    for (let i = start; i <= end; i++) {
      selectedIndices.add(i)
    }
  }

  if (selectedIndices.size === 0) {
    return segments.slice(0, MAX_SEGMENTS)
  }

  return Array.from(selectedIndices)
    .sort((a, b) => a - b)
    .map((i) => segments[i])
    .slice(0, MAX_SEGMENTS)
}

function rankVectorMatches(
  questionVector: Float32Array,
  embeddings: Map<string, Float32Array>,
  topK: number,
): string[] {
  const scored: { id: string; score: number }[] = []
  for (const [id, vector] of embeddings) {
    scored.push({ id, score: cosineSimilarity(questionVector, vector) })
  }
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, topK).map((row) => row.id)
}

function reciprocalRankFusion(rankLists: string[][], k = 60): string[] {
  const scores = new Map<string, number>()
  for (const list of rankLists) {
    for (let i = 0; i < list.length; i++) {
      const id = list[i]
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + i + 1))
    }
  }
  return Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
}

export async function selectVectorContext(
  segments: TranscriptSegment[],
  question: string,
  options?: ContextSelectorOptions,
): Promise<ContextSelection> {
  const projectId = options?.projectId
  if (!projectId || segments.length === 0) {
    return { segments: [], estimatedTokens: 0, strategy: 'keyword' }
  }

  const embeddings = loadEmbeddings(projectId)
  if (embeddings.size === 0) {
    return { segments: segments.slice(0, MAX_SEGMENTS), estimatedTokens: estimateTokens(segments), strategy: 'full' }
  }

  const [questionVector] = await embed([question])
  const topIds = rankVectorMatches(new Float32Array(questionVector), embeddings, VECTOR_TOP_K)
  const selected = expandNeighbors(segments, topIds)
  return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'keyword' }
}

export async function selectHybridContext(
  segments: TranscriptSegment[],
  question: string,
  options?: ContextSelectorOptions,
): Promise<ContextSelection> {
  const projectId = options?.projectId
  if (!projectId || segments.length === 0) {
    return { segments: [], estimatedTokens: 0, strategy: 'keyword' }
  }

  const terms = extractSearchTerms(question)
  const ftsRanked = searchFts(projectId, terms)

  const embeddings = loadEmbeddings(projectId)
  let vectorRanked: string[] = []
  if (embeddings.size > 0) {
    const [questionVector] = await embed([question])
    vectorRanked = rankVectorMatches(new Float32Array(questionVector), embeddings, VECTOR_TOP_K)
  }

  const fused = reciprocalRankFusion([ftsRanked, vectorRanked]).slice(0, VECTOR_TOP_K)
  const selected = expandNeighbors(segments, fused.length > 0 ? fused : ftsRanked.slice(0, VECTOR_TOP_K))
  return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'keyword' }
}
