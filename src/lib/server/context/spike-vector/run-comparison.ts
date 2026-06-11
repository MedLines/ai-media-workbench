// SPIKE / THROWAWAY — plan 007 vector retrieval spike. Do not import from production code.

import { db } from '@/db/index'
import { transcriptSegments } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import { KeywordContextSelector } from '@/lib/server/context/keyword-context-selector'
import type { TranscriptSegment } from '@/lib/workbench/types'
import { buildIndex } from './build-index'
import { EVAL_QUESTIONS, SPIKE_CORPUS_PROJECT_ID } from './corpus'
import { getEmbeddingBackendInfo } from './embed'
import { selectHybridContext, selectVectorContext } from './retrieve'

type StrategyName = 'keyword' | 'vector-only' | 'hybrid'

interface ComparisonRow {
  questionId: string
  kind: string
  strategy: StrategyName
  segmentCount: number
  recall: boolean
  latencyMs: number
}

function loadCorpusSegments(projectId: string): TranscriptSegment[] {
  return db
    .select({
      id: transcriptSegments.id,
      startMs: transcriptSegments.startMs,
      endMs: transcriptSegments.endMs,
      text: transcriptSegments.text,
      speaker: transcriptSegments.speaker,
    })
    .from(transcriptSegments)
    .where(eq(transcriptSegments.projectId, projectId))
    .orderBy(asc(transcriptSegments.position))
    .all()
    .map((row) => ({
      id: row.id,
      startMs: row.startMs,
      endMs: row.endMs,
      text: row.text,
      speaker: row.speaker ?? undefined,
    }))
}

function hasRecall(selected: TranscriptSegment[], expectedIds: string[]): boolean {
  const selectedIds = new Set(selected.map((seg) => seg.id))
  return expectedIds.some((id) => selectedIds.has(id))
}

async function runStrategy(
  strategy: StrategyName,
  segments: TranscriptSegment[],
  question: string,
  projectId: string,
  keywordSelector: KeywordContextSelector,
) {
  const started = performance.now()
  let selection
  if (strategy === 'keyword') {
    selection = await keywordSelector.selectContext(segments, question, { projectId })
  } else if (strategy === 'vector-only') {
    selection = await selectVectorContext(segments, question, { projectId })
  } else {
    selection = await selectHybridContext(segments, question, { projectId })
  }
  return {
    selection,
    latencyMs: Math.round(performance.now() - started),
  }
}

async function main() {
  console.log('Plan 007 vector retrieval spike — comparison run\n')
  console.log(`Corpus project: ${SPIKE_CORPUS_PROJECT_ID}`)

  const segments = loadCorpusSegments(SPIKE_CORPUS_PROJECT_ID)
  console.log(`Corpus segments: ${segments.length}`)
  if (segments.length < 300) {
    console.error('STOP: corpus has fewer than 300 segments')
    process.exit(1)
  }

  console.log('\nBuilding spike embeddings index...')
  const indexResult = await buildIndex(SPIKE_CORPUS_PROJECT_ID)
  const backendInfo = getEmbeddingBackendInfo()
  console.log('Index result:', indexResult)
  console.log('Embedding backend:', backendInfo)

  const keywordSelector = new KeywordContextSelector()
  const rows: ComparisonRow[] = []

  for (const evalQuestion of EVAL_QUESTIONS) {
    for (const strategy of ['keyword', 'vector-only', 'hybrid'] as const) {
      const { selection, latencyMs } = await runStrategy(
        strategy,
        segments,
        evalQuestion.question,
        SPIKE_CORPUS_PROJECT_ID,
        keywordSelector,
      )
      rows.push({
        questionId: evalQuestion.id,
        kind: evalQuestion.kind,
        strategy,
        segmentCount: selection.segments.length,
        recall: hasRecall(selection.segments, evalQuestion.expectedSegmentIds),
        latencyMs,
      })
    }
  }

  console.log('\nComparison table:')
  console.log('question | kind | strategy | segments | recall | latency_ms')
  for (const row of rows) {
    console.log(
      `${row.questionId} | ${row.kind} | ${row.strategy} | ${row.segmentCount} | ${row.recall ? 'yes' : 'no'} | ${row.latencyMs}`,
    )
  }

  const summarize = (kind: 'exact' | 'paraphrase', strategy: StrategyName) => {
    const subset = rows.filter((row) => row.kind === kind && row.strategy === strategy)
    const hits = subset.filter((row) => row.recall).length
    const avgLatency = subset.reduce((sum, row) => sum + row.latencyMs, 0) / subset.length
    return { hits, total: subset.length, avgLatency: Math.round(avgLatency) }
  }

  console.log('\nRecall summary:')
  for (const strategy of ['keyword', 'vector-only', 'hybrid'] as const) {
    const exact = summarize('exact', strategy)
    const paraphrase = summarize('paraphrase', strategy)
    console.log(
      `${strategy}: exact ${exact.hits}/${exact.total}, paraphrase ${paraphrase.hits}/${paraphrase.total}, avg latency ${Math.round((exact.avgLatency + paraphrase.avgLatency) / 2)}ms`,
    )
  }

  console.log('\nSpike table spike_segment_embeddings left in place for inspection.')
}

main().catch((err) => {
  console.error('Spike comparison failed:', err)
  process.exit(1)
})
