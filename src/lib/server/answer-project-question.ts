import { getMediaProjectById } from '@/db/queries/get-media-project'
import { getAnalysisProvider } from '@/lib/server/analysis/get-analysis-provider'
import type { AnalysisProviderErrorDetails } from '@/lib/server/analysis/types'
import { buildAnalysisInput, buildRetryAnalysisInput, getTaskProfile } from '@/lib/server/analysis/task-profiles'
import { getContextSelector } from '@/lib/server/context/get-context-selector'
import { extractJsonStr } from '@/lib/server/generate-extracted-items'
import type { QaBlock, SourceCitation, SourceRange, StructuredAnswer } from '@/lib/workbench/types'

interface AnswerProjectQuestionSuccess {
  success: true
  result: StructuredAnswer
}

interface AnswerProjectQuestionError {
  success: false
  error: string
}

type AnswerProjectQuestionOutcome = AnswerProjectQuestionSuccess | AnswerProjectQuestionError

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

const qaProfile = getTaskProfile('qa')

export const BLOCK_TYPES = new Set(['paragraph', 'quote', 'list'])

export const SYSTEM_PROMPT = `You are a precise Q&A assistant. You answer questions about transcripts by citing specific segments.

CRITICAL RULES:
- Do NOT think step by step.
- Do NOT include reasoning or explanations.
- Do NOT output any thinking, chain-of-thought, or internal monologue.
- Return ONLY a valid JSON object. No markdown, no code fences, no commentary.
- The JSON object must have "blocks" (array of block objects).
- Each block has "type" ("paragraph", "quote", or "list"), plus "text" or "items", and optional "citations" (array).
- paragraph and quote blocks need non-empty "text". list blocks need non-empty "items" (array of strings).
- quote blocks may include optional "attribution" (string).
- citations must be objects with "segment_id", "startMs", and "endMs".
- segment_id must be copied exactly from the transcript id= values below. Do NOT invent ids like seg-01.
- startMs and endMs must be numbers from the cited segment.
- At least one block MUST include citations. The answer is invalid without them.
- Use multiple blocks when helpful (paragraph for summary, quote for exact wording, list for takeaways).
- Cite each segment at most once across the entire answer. Put citations on the block they best support.
/no_think`

export function buildJsonExample(transcript: TranscriptSeg[]): string {
  const first = transcript[0]
  const second = transcript[1] ?? first
  if (!first) {
    return '{"blocks":[{"type":"paragraph","text":"Answer text.","citations":[{"segment_id":"seg-example","startMs":0,"endMs":5000}]}]}'
  }

  return JSON.stringify({
    blocks: [
      {
        type: 'paragraph',
        text: 'The speaker discusses the topic in an early segment.',
        citations: [{ segment_id: first.id, startMs: first.startMs, endMs: first.endMs }],
      },
      {
        type: 'quote',
        text: 'Exact wording from the transcript.',
      },
      {
        type: 'list',
        items: ['Key point one', 'Key point two'],
        citations: [{ segment_id: second.id, startMs: second.startMs, endMs: second.endMs }],
      },
    ],
  })
}

export function buildLlamaPrompt(question: string, transcript: TranscriptSeg[]): string {
  const transcriptText = formatTranscriptForPrompt(transcript)
  const jsonExample = buildJsonExample(transcript)

  return `Answer this question about the transcript. Return ONLY a valid JSON object with a "blocks" array.

Required shape:
${jsonExample}

Rules:
- "blocks" must be a non-empty array. Each block has "type" (paragraph, quote, or list).
- paragraph/quote: non-empty "text". list: non-empty "items" array of strings.
- At least one block MUST include "citations" with segment_id, startMs, endMs copied from the transcript.
- Use the exact segment_id strings shown as id= in the transcript. Do NOT invent ids.
- Cite each segment at most once across all blocks. Attach citations to the block they best support.
- Cite segments that support your answer. If the transcript cannot answer the question, say so in a paragraph block and cite the closest segment.

Do NOT return a bare string. Do NOT return legacy {"answer":...} unless you must. Return ONLY the JSON object. No thinking. /no_think

Question: ${question}

Transcript:
${transcriptText}`
}

function buildRepairPrompt(question: string, transcript: TranscriptSeg[]): string {
  const transcriptText = formatTranscriptForPrompt(transcript)
  const jsonExample = buildJsonExample(transcript)

  return `[ERROR: Your previous response did not match the required format. You must return ONLY a valid JSON object with a "blocks" array. Each block needs "type" (paragraph|quote|list), "text" or "items", and at least one block must include valid "citations". Do NOT return a bare string. Do NOT include markdown, prose, comments, or reasoning.]

Return ONLY this shape:
${jsonExample}

Now answer this question using the transcript. /no_think

Question: ${question}

Transcript:
${transcriptText}`
}

function buildCitationRepairPrompt(question: string, transcript: TranscriptSeg[]): string {
  const transcriptText = formatTranscriptForPrompt(transcript)
  const jsonExample = buildJsonExample(transcript)
  const idSamples = transcript
    .slice(0, 8)
    .map((seg) => `- segment_id: "${seg.id}" startMs: ${seg.startMs} endMs: ${seg.endMs}`)
    .join('\n')

  return `[ERROR: Your previous response had no valid citations. You MUST include citations copied from the transcript below.

Use these exact segment_id values (examples):
${idSamples}

Return ONLY this shape:
${jsonExample}

Rules:
- At least one block MUST include a citations array.
- Each citation needs segment_id, startMs, and endMs from the transcript above.
- Copy segment_id exactly as shown after id= in the transcript.

Question: ${question}

Transcript:
${transcriptText}`
}

function buildReasoningRetryPrompt(question: string, transcript: TranscriptSeg[]): string {
  const transcriptText = formatTranscriptForPrompt(transcript)

  return `[IMPORTANT: Your previous response produced only reasoning/thinking content with no final answer. You MUST output ONLY the JSON object below. No reasoning. No thinking. No explanation. Return ONLY {"blocks": [...]} /no_think]

Return ONLY a JSON object with a "blocks" array answering this question. No thinking. No explanation. /no_think

Question: ${question}

Transcript:
${transcriptText}`
}

function formatTranscriptForPrompt(transcript: TranscriptSeg[]): string {
  return transcript
    .slice(0, 120)
    .map((seg, index) => `[${index}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')
}

export type ParseAnswerRetryReason =
  | 'empty_answer'
  | 'no_citations'
  | 'invalid_citations'
  | 'malformed_json'
  | 'unknown_format'

export interface ParsedAnswerOutput {
  structured: StructuredAnswer | null
  error?: string
  retryReason?: ParseAnswerRetryReason
}

function buildTranscriptMaps(transcript: TranscriptSeg[]) {
  return {
    validIds: new Set(transcript.map((seg) => seg.id)),
    idToStartMs: new Map(transcript.map((seg) => [seg.id, seg.startMs])),
    idToEndMs: new Map(transcript.map((seg) => [seg.id, seg.endMs])),
    idToText: new Map(transcript.map((seg) => [seg.id, seg.text])),
  }
}

function parseMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return NaN
}

function resolveCitationSegmentId(
  rawSegmentId: string,
  startMs: number,
  endMs: number,
  transcript: TranscriptSeg[],
  validIds: Set<string>,
): string | null {
  if (rawSegmentId && validIds.has(rawSegmentId)) {
    return rawSegmentId
  }

  if (/^\d+$/.test(rawSegmentId)) {
    const index = Number.parseInt(rawSegmentId, 10)
    if (index >= 0 && index < transcript.length) {
      return transcript[index].id
    }
  }

  if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
    const exact = transcript.find((seg) => seg.startMs === startMs && seg.endMs === endMs)
    if (exact) return exact.id
  }

  if (!Number.isNaN(startMs)) {
    const containing = transcript.find((seg) => startMs >= seg.startMs && startMs < seg.endMs)
    if (containing) return containing.id
  }

  return null
}

export function validateCitations(
  rawCitations: unknown,
  transcript: TranscriptSeg[],
): { citations: SourceRange[]; skippedReasons: string[] } {
  const { validIds, idToStartMs, idToEndMs, idToText } = buildTranscriptMaps(transcript)
  const citations: SourceRange[] = []
  const skippedReasons: string[] = []

  if (!Array.isArray(rawCitations)) {
    return { citations, skippedReasons }
  }

  for (const cit of rawCitations) {
    if (typeof cit !== 'object' || cit === null) {
      skippedReasons.push('non-object citation entry')
      continue
    }
    const c = cit as Record<string, unknown>

    const rawSegmentId = String(c.segment_id ?? c.segmentId ?? '')
    const startMs = parseMs(c.startMs)
    const endMs = parseMs(c.endMs)
    const resolvedSegmentId = resolveCitationSegmentId(rawSegmentId, startMs, endMs, transcript, validIds)

    if (!resolvedSegmentId) {
      if (!rawSegmentId) {
        skippedReasons.push('citation missing segment_id')
      } else {
        skippedReasons.push(`citation references unknown segment_id "${rawSegmentId}"`)
      }
      continue
    }

    citations.push({
      segmentId: resolvedSegmentId,
      startMs: Number.isNaN(startMs) ? (idToStartMs.get(resolvedSegmentId) ?? 0) : startMs,
      endMs: Number.isNaN(endMs) ? (idToEndMs.get(resolvedSegmentId) ?? 0) : endMs,
      ...(idToText.has(resolvedSegmentId) ? { text: idToText.get(resolvedSegmentId) } : {}),
    })
  }

  return { citations, skippedReasons }
}

function mergeCitationRanges(ranges: SourceRange[]): SourceCitation {
  const seen = new Set<string>()
  const merged: SourceRange[] = []
  for (const range of ranges) {
    const key = `${range.segmentId}:${range.startMs}:${range.endMs}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(range)
  }
  return { ranges: merged }
}

function wrapLegacyAnswer(answer: string, citations: SourceRange[]): StructuredAnswer {
  const citation = mergeCitationRanges(citations)
  return {
    kind: 'blocks',
    blocks: [
      {
        kind: 'paragraph',
        text: answer,
        citations: citation.ranges.length > 0 ? citation : undefined,
      },
    ],
    citations: citation,
  }
}

function parseRawBlock(
  raw: unknown,
  transcript: TranscriptSeg[],
): { block: QaBlock } | { error: string; retryReason: ParseAnswerRetryReason } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { error: 'Block must be a JSON object.', retryReason: 'unknown_format' }
  }

  const obj = raw as Record<string, unknown>
  const type = String(obj.type ?? '')
  if (!BLOCK_TYPES.has(type)) {
    return { error: `Unknown block type "${type}".`, retryReason: 'unknown_format' }
  }

  const { citations: blockCitations } = validateCitations(obj.citations, transcript)
  const citationProp = blockCitations.length > 0 ? { citations: { ranges: blockCitations } } : {}

  if (type === 'list') {
    if (!Array.isArray(obj.items) || obj.items.length === 0) {
      return { error: 'List block must have a non-empty "items" array.', retryReason: 'unknown_format' }
    }
    const items = obj.items.map((item) => String(item).trim()).filter(Boolean)
    if (items.length === 0) {
      return { error: 'List block items must be non-empty strings.', retryReason: 'unknown_format' }
    }
    return { block: { kind: 'list', items, ...citationProp } }
  }

  const text = typeof obj.text === 'string' ? obj.text.trim() : ''
  if (!text) {
    return { error: `${type} block must have non-empty "text".`, retryReason: 'unknown_format' }
  }

  if (type === 'quote') {
    const attribution = typeof obj.attribution === 'string' ? obj.attribution.trim() : undefined
    return {
      block: {
        kind: 'quote',
        text,
        ...(attribution ? { attribution } : {}),
        ...citationProp,
      },
    }
  }

  return { block: { kind: 'paragraph', text, ...citationProp } }
}

function parseBlocksShape(
  rawBlocks: unknown[],
  transcript: TranscriptSeg[],
): ParsedAnswerOutput {
  if (rawBlocks.length === 0) {
    return { structured: null, error: 'Model returned an empty blocks array.', retryReason: 'empty_answer' }
  }

  const blocks: QaBlock[] = []
  const allRanges: SourceRange[] = []

  for (const raw of rawBlocks) {
    const parsed = parseRawBlock(raw, transcript)
    if ('error' in parsed) {
      return { structured: null, error: parsed.error, retryReason: parsed.retryReason }
    }
    blocks.push(parsed.block)
    if (parsed.block.citations?.ranges.length) {
      allRanges.push(...parsed.block.citations.ranges)
    }
  }

  const citations = mergeCitationRanges(allRanges)

  if (transcript.length > 0 && citations.ranges.length === 0) {
    return {
      structured: null,
      error: 'Model returned blocks with no valid citations from a transcript with content.',
      retryReason: 'no_citations',
    }
  }

  return {
    structured: {
      kind: 'blocks',
      blocks,
      citations,
    },
  }
}

function parseLegacyShape(
  obj: Record<string, unknown>,
  transcript: TranscriptSeg[],
): ParsedAnswerOutput {
  const answer = typeof obj.answer === 'string' ? obj.answer.trim() : ''
  if (!answer) {
    return { structured: null, error: 'Model returned an empty answer.', retryReason: 'empty_answer' }
  }

  const rawCitations = Array.isArray(obj.citations) ? obj.citations : []
  if (transcript.length > 0 && rawCitations.length === 0) {
    return { structured: null, error: 'Model returned no citations from a transcript with content.', retryReason: 'no_citations' }
  }

  const { citations, skippedReasons } = validateCitations(rawCitations, transcript)

  if (transcript.length > 0 && citations.length === 0 && rawCitations.length > 0) {
    const reasonStr = skippedReasons.length > 0 ? ` Reasons: ${skippedReasons.join('; ')}` : ''
    return {
      structured: null,
      error: `All citations were invalid.${reasonStr}`,
      retryReason: 'invalid_citations',
    }
  }

  return { structured: wrapLegacyAnswer(answer, citations) }
}

export function parseAnswerModelOutput(
  text: string,
  transcript: TranscriptSeg[],
): ParsedAnswerOutput {
  const jsonStr = extractJsonStr(text)

  if (!jsonStr) {
    return {
      structured: null,
      error: `Model output does not contain valid JSON. Output starts with: ${text.substring(0, 200)}`,
      retryReason: 'unknown_format',
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return {
      structured: null,
      error: `JSON parse error: ${msg}. Output starts with: ${jsonStr.substring(0, 200)}`,
      retryReason: 'malformed_json',
    }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      structured: null,
      error: 'Model output is not a JSON object (expected {"blocks": [...]}).',
      retryReason: 'unknown_format',
    }
  }

  const obj = parsed as Record<string, unknown>

  if (Array.isArray(obj.blocks)) {
    return parseBlocksShape(obj.blocks, transcript)
  }

  if (typeof obj.answer === 'string') {
    return parseLegacyShape(obj, transcript)
  }

  return {
    structured: null,
    error: 'Model output missing "blocks" array or legacy "answer" field.',
    retryReason: 'unknown_format',
  }
}

function isStructuredAnswerUsable(parsed: ParsedAnswerOutput, transcript: TranscriptSeg[]): boolean {
  if (!parsed.structured || parsed.structured.blocks.length === 0) return false
  if (transcript.length === 0) return true
  return parsed.structured.citations.ranges.length > 0
}

function findRelevantSegment(question: string, transcript: TranscriptSeg[]): TranscriptSeg | null {
  const words = question.toLowerCase().split(/\s+/).filter((w) => w.length >= 3)

  for (const seg of transcript) {
    const text = seg.text.toLowerCase()
    if (words.some((w) => text.includes(w))) {
      return seg
    }
  }

  return transcript[0] ?? null
}

function buildMockStructuredAnswer(question: string, transcript: TranscriptSeg[]): StructuredAnswer | null {
  if (transcript.length === 0) return null

  const relevant = findRelevantSegment(question, transcript) ?? transcript[0]
  const second = transcript[1] ?? relevant
  const quoteText = relevant.text.length > 120 ? `${relevant.text.substring(0, 120)}...` : relevant.text

  const relevantRange: SourceRange = {
    segmentId: relevant.id,
    startMs: relevant.startMs,
    endMs: relevant.endMs,
    text: relevant.text,
  }
  const secondRange: SourceRange = {
    segmentId: second.id,
    startMs: second.startMs,
    endMs: second.endMs,
    text: second.text,
  }

  const blocks: QaBlock[] = [
    {
      kind: 'paragraph',
      text: `Based on the transcript, this topic is discussed starting at ${formatMs(relevant.startMs)}.`,
      citations: { ranges: [relevantRange] },
    },
    {
      kind: 'quote',
      text: quoteText,
      ...(relevant.speaker ? { attribution: relevant.speaker } : {}),
      citations: { ranges: [relevantRange] },
    },
    {
      kind: 'list',
      items: ['Key point from the cited segment', 'Additional context appears elsewhere in the transcript'],
      citations: { ranges: [secondRange] },
    },
  ]

  return {
    kind: 'blocks',
    blocks,
    citations: mergeCitationRanges([relevantRange, secondRange]),
  }
}

function formatMs(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function isRetryableEmptyContent(details: AnalysisProviderErrorDetails | undefined): boolean {
  if (!details) return false
  return details.emptyContent === true && details.hasReasoningContent === true
}

async function tryRepairParse(
  question: string,
  contextSegments: TranscriptSeg[],
  provider: ReturnType<typeof getAnalysisProvider>,
  retryReason?: ParseAnswerRetryReason,
): Promise<AnswerProjectQuestionOutcome | null> {
  const userPrompt = retryReason === 'no_citations' || retryReason === 'invalid_citations'
    ? buildCitationRepairPrompt(question, contextSegments)
    : buildRepairPrompt(question, contextSegments)

  const repairResult = await provider.generate(
    buildRetryAnalysisInput(qaProfile, {
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
    }),
  )

  if (!repairResult.success) {
    return { success: false, error: `Analysis provider failed on repair attempt: ${repairResult.error}` }
  }

  const repairParsed = parseAnswerModelOutput(repairResult.text, contextSegments)
  if (isStructuredAnswerUsable(repairParsed, contextSegments) && repairParsed.structured) {
    return { success: true, result: repairParsed.structured }
  }

  return {
    success: false,
    error: repairParsed.error ?? 'Repair attempt also failed to parse model output.',
  }
}

export async function answerProjectQuestion(
  projectId: string,
  question: string,
): Promise<AnswerProjectQuestionOutcome> {
  const project = await getMediaProjectById(projectId)
  if (!project) {
    return { success: false, error: `Project not found: ${projectId}` }
  }

  if (project.transcript.length === 0) {
    return { success: false, error: 'Cannot answer question: project has no transcript segments' }
  }

  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'

  if (providerName === 'mock') {
    const mockResult = buildMockStructuredAnswer(question, project.transcript)
    if (!mockResult) {
      return { success: false, error: 'No relevant transcript segments found for the question.' }
    }
    return { success: true, result: mockResult }
  }

  const provider = getAnalysisProvider()
  const selector = getContextSelector()
  const contextResult = await selector.selectContext(
    project.transcript,
    question,
    { projectId: project.id },
  )
  const contextSegments = contextResult.segments

  if (process.env.NODE_ENV !== 'production') {
    console.log(
      `[context-selection] strategy=${contextResult.strategy} config=${process.env.CONTEXT_STRATEGY ?? 'full'} total=${project.transcript.length} selected=${contextResult.segments.length} tokens≈${contextResult.estimatedTokens}`,
    )
  }

  const providerResult = await provider.generate(
    buildAnalysisInput(qaProfile, {
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: buildLlamaPrompt(question, contextSegments),
    }),
  )

  let finalResult = providerResult

  if (!providerResult.success && isRetryableEmptyContent(providerResult.details)) {
    console.log('[answerProjectQuestion] First attempt returned reasoning-only content. Retrying with stronger no-thinking prompt.')

    const retryResult = await provider.generate(
      buildRetryAnalysisInput(qaProfile, {
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildReasoningRetryPrompt(question, contextSegments),
      }),
    )

    if (retryResult.success) {
      finalResult = retryResult
    } else {
      return { success: false, error: providerResult.error }
    }
  }

  if (!finalResult.success) {
    return { success: false, error: `Analysis provider failed: ${finalResult.error}` }
  }

  const parsed = parseAnswerModelOutput(finalResult.text, contextSegments)

  if (!isStructuredAnswerUsable(parsed, contextSegments)) {
    if (parsed.retryReason) {
      console.log(`[answerProjectQuestion] Parse error (${parsed.retryReason}): ${parsed.error}. Retrying with repair prompt.`)
      return (await tryRepairParse(question, contextSegments, provider, parsed.retryReason)) ?? {
        success: false,
        error: parsed.error ?? 'Failed to parse model answer output.',
      }
    }
    return { success: false, error: parsed.error ?? 'Failed to parse model answer output.' }
  }

  return { success: true, result: parsed.structured! }
}
