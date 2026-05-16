import { sqlite } from '@/db/index'
import type { TranscriptSegment } from '@/lib/workbench/types'
import type { ContextSelection, ContextSelector, ContextSelectorOptions } from './types'

const CHARS_PER_TOKEN = 4
const MAX_SEGMENTS = 120
const FULL_CONTEXT_MAX_SEGMENTS = 30
const NEIGHBOR_WINDOW = 2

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

function searchFts(projectId: string, terms: string[]): Set<string> {
  if (terms.length === 0) return new Set()

  const query = terms.map((t) => `"${t}"`).join(' OR ')
  try {
    const rows = sqlite
      .prepare(
        "SELECT segment_id FROM transcript_segments_fts WHERE project_id = ? AND transcript_segments_fts MATCH ? ORDER BY rank",
      )
      .all(projectId, query) as Array<{ segment_id: string }>
    return new Set(rows.map((r) => r.segment_id))
  } catch {
    return new Set()
  }
}

export class KeywordContextSelector implements ContextSelector {
  async selectContext(
    segments: TranscriptSegment[],
    question: string,
    options?: ContextSelectorOptions,
  ): Promise<ContextSelection> {
    if (segments.length === 0) {
      return { segments: [], estimatedTokens: 0, strategy: 'keyword' }
    }

    if (segments.length <= FULL_CONTEXT_MAX_SEGMENTS) {
      const selected = segments.slice(0, MAX_SEGMENTS)
      return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'full' }
    }

    const terms = extractSearchTerms(question)
    if (terms.length === 0) {
      const selected = segments.slice(0, MAX_SEGMENTS)
      return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'full' }
    }

    const projectId = options?.projectId
    if (!projectId) {
      const selected = segments.slice(0, MAX_SEGMENTS)
      return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'full' }
    }

    const matchedIds = searchFts(projectId, terms)
    if (matchedIds.size === 0) {
      const selected = segments.slice(0, MAX_SEGMENTS)
      return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'full' }
    }

    const segById = new Map<string, { segment: TranscriptSegment; index: number }>()
    for (let i = 0; i < segments.length; i++) {
      segById.set(segments[i].id, { segment: segments[i], index: i })
    }

    const selectedIndices = new Set<number>()
    for (const id of matchedIds) {
      const entry = segById.get(id)
      if (!entry) continue
      const start = Math.max(0, entry.index - NEIGHBOR_WINDOW)
      const end = Math.min(segments.length - 1, entry.index + NEIGHBOR_WINDOW)
      for (let i = start; i <= end; i++) {
        selectedIndices.add(i)
      }
    }

    if (selectedIndices.size === 0) {
      const selected = segments.slice(0, MAX_SEGMENTS)
      return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'full' }
    }

    const sortedIndices = Array.from(selectedIndices).sort((a, b) => a - b)
    const selected = sortedIndices.map((i) => segments[i]).slice(0, MAX_SEGMENTS)

    return { segments: selected, estimatedTokens: estimateTokens(selected), strategy: 'keyword' }
  }
}