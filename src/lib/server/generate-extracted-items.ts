import { getMediaProjectById } from '@/db/queries/get-media-project'
import { replaceProjectExtractedItems } from '@/db/queries/update-extracted-items'
import { getAnalysisProvider } from '@/lib/server/analysis/get-analysis-provider'
import type { AnalysisInput, AnalysisProviderErrorDetails } from '@/lib/server/analysis/types'
import { buildAnalysisInput, buildRetryAnalysisInput, getCappedMaxTokens, getTaskProfile } from '@/lib/server/analysis/task-profiles'
import { buildRepresentativeTranscriptContext } from '@/lib/server/context/build-representative-transcript-context'
import type { ReplaceExtractedItemInput } from '@/db/queries/update-extracted-items'
import type { ExtractedItemType } from '@/lib/workbench/types'

interface GenerateExtractedItemsResult {
  success: true
  count: number
}

interface GenerateExtractedItemsError {
  success: false
  error: string
}

type GenerateResult = GenerateExtractedItemsResult | GenerateExtractedItemsError

const extractedItemsProfile = getTaskProfile('extracted-items')

const VALID_TYPES = new Set<string>(['quote', 'insight', 'key_moment'])
const LONG_TRANSCRIPT_DURATION_THRESHOLD_MS = 10 * 60 * 1000
const LONG_TRANSCRIPT_SEGMENT_THRESHOLD = 180
const REPRESENTATIVE_CONTEXT_MAX_SEGMENTS = 140
const ANALYSIS_STAGE_TIMEOUT_MS = parseInt(process.env.ANALYSIS_STAGE_TIMEOUT_MS ?? '120000', 10)

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

interface ItemCountRange {
  min: number
  max: number
  target: number
}

function getTranscriptDurationMs(transcript: TranscriptSeg[]): number {
  if (transcript.length === 0) return 0
  return Math.max(0, transcript[transcript.length - 1].endMs - transcript[0].startMs)
}

function getItemCountRange(transcript: TranscriptSeg[]): ItemCountRange {
  const durationSec = getTranscriptDurationMs(transcript) / 1000
  if (durationSec < 300) return { min: 3, max: 3, target: 3 }
  if (durationSec < 1800) return { min: 5, max: 8, target: 6 }
  return { min: 8, max: 12, target: 10 }
}

function shouldUseRepresentativeContext(transcript: TranscriptSeg[]): boolean {
  return transcript.length >= LONG_TRANSCRIPT_SEGMENT_THRESHOLD
    || getTranscriptDurationMs(transcript) >= LONG_TRANSCRIPT_DURATION_THRESHOLD_MS
}

const SYSTEM_PROMPT = `You are a precise transcript analysis assistant. You extract structured items from transcripts.

CRITICAL RULES:
- Do NOT think step by step.
- Do NOT include reasoning or explanations.
- Do NOT output any thinking, chain-of-thought, or internal monologue.
- Return ONLY a valid JSON object. No markdown, no code fences, no commentary.
- The JSON object must have an "items" array.
- Do NOT return a bare array. Do NOT return a single item object.
/no_think`

const JSON_EXAMPLE = `{"items":[{"type":"quote","title":"Memorable statement","content":"The speaker said X.","timestamp":3500,"segment_id":"seg-02"},{"type":"insight","title":"Key takeaway","content":"The main idea is Y.","timestamp":8200,"segment_id":"seg-03"},{"type":"key_moment","title":"Turning point","content":"The conversation shifted when Z was mentioned.","timestamp":0,"segment_id":"seg-01"}]}`

function buildLlamaPrompt(transcript: TranscriptSeg[], count: ItemCountRange): string {
  const transcriptText = transcript
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  const countRule = count.min === count.max
    ? `Return exactly ${count.target} items.`
    : `Return ${count.min}-${count.max} items (target ${count.target}).`

  const coverageRule = count.max > 3
    ? 'Include at least one of each type: quote, insight, key_moment. Additional items can be any of these types.'
    : 'Return one quote, one insight, and one key_moment.'

  return `Extract structured items from this transcript. Return ONLY a valid JSON object with an "items" array.

Required shape:
${JSON_EXAMPLE}

Rules:
- ${countRule}
- ${coverageRule}
- Each item must have: type, title, content, timestamp (ms), segment_id.
- segment_id must be one of the ids from the transcript below. Do NOT invent ids.
- timestamp must be a number in milliseconds from the relevant segment.
- Prefer diverse items across the full timeline, not just the beginning.

Do NOT return a single item. Do NOT return a bare array. Return ONLY the JSON object. No thinking. /no_think

Transcript:
${transcriptText}`
}

function buildRepairPrompt(transcript: TranscriptSeg[], count: ItemCountRange): string {
  const transcriptText = transcript
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  const countRule = count.min === count.max
    ? `exactly ${count.target}`
    : `${count.min}-${count.max}`

  return `[ERROR: Your previous response did not match the required format. You must return ONLY a valid JSON object with an "items" array. Do NOT return a bare array. Do NOT return a single item. Do NOT include markdown, prose, comments, or reasoning.]

Return ONLY this shape:
${JSON_EXAMPLE}

Now extract ${countRule} items from the transcript, with at least one quote, one insight, and one key_moment. Use only segment ids from the transcript. /no_think

Transcript:
${transcriptText}`
}

function buildReasoningRetryPrompt(transcript: TranscriptSeg[], count: ItemCountRange): string {
  const transcriptText = transcript
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `[IMPORTANT: Your previous response produced only reasoning/thinking content with no final answer. You MUST output ONLY the JSON object below. No reasoning. No thinking. No explanation. Return ONLY {"items": [...]} /no_think]

Return ONLY a JSON object with an "items" array of ${count.min}-${count.max} extracted items from this transcript. Include quote, insight, and key_moment types. No thinking. No explanation. /no_think

Transcript:
${transcriptText}`
}

function findBalancedJson(text: string, openChar: string, closeChar: string): string | null {
  const start = text.indexOf(openChar)
  if (start === -1) return null
  let depth = 0
  let inString = false
  let escape = false
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (escape) { escape = false; continue }
    if (ch === '\\') { escape = true; continue }
    if (ch === '"') { inString = !inString; continue }
    if (inString) continue
    if (ch === openChar) depth++
    else if (ch === closeChar) {
      depth--
      if (depth === 0) return text.substring(start, i + 1)
    }
  }
  return null
}

function extractJsonStr(text: string): string | null {
  const trimmed = text.trim()
  const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)```/)
  if (fenceMatch) {
    return fenceMatch[1].trim()
  }

  const objIdx = trimmed.indexOf('{')
  const arrIdx = trimmed.indexOf('[')

  if (objIdx !== -1 && (arrIdx === -1 || objIdx <= arrIdx)) {
    const result = findBalancedJson(trimmed, '{', '}')
    if (result) return result
  }

  if (arrIdx !== -1 && (objIdx === -1 || arrIdx < objIdx)) {
    const result = findBalancedJson(trimmed, '[', ']')
    if (result) return result
  }

  if (objIdx !== -1) {
    const result = findBalancedJson(trimmed, '{', '}')
    if (result) return result
  }
  if (arrIdx !== -1) {
    const result = findBalancedJson(trimmed, '[', ']')
    if (result) return result
  }

  return null
}

interface ParsedOutput {
  items: ReplaceExtractedItemInput[]
  error?: string
  retryReason?: 'single_object' | 'wrong_count' | 'malformed_json' | 'unknown_format'
}

function parseExtractedItemsModelOutput(
  text: string,
  transcript: TranscriptSeg[],
  expected: ItemCountRange = { min: 3, max: 3, target: 3 },
): ParsedOutput {
  const jsonStr = extractJsonStr(text)
  if (!jsonStr) {
    return { items: [], error: `Model output does not contain valid JSON. Output starts with: ${text.substring(0, 200)}`, retryReason: 'unknown_format' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { items: [], error: `JSON parse error: ${msg}. Output starts with: ${jsonStr.substring(0, 200)}`, retryReason: 'malformed_json' }
  }

  let rawItems: unknown[]
  if (typeof parsed === 'object' && parsed !== null && 'items' in parsed && Array.isArray((parsed as Record<string, unknown>).items)) {
    rawItems = (parsed as Record<string, unknown>).items as unknown[]
  } else if (Array.isArray(parsed)) {
    rawItems = parsed
  } else if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && !('items' in parsed)) {
    return { items: [], error: 'Model returned a single item object instead of {"items": [...]}.', retryReason: 'single_object' }
  } else {
    return { items: [], error: 'Model output is not a recognized JSON format (expected {"items": [...]}).', retryReason: 'unknown_format' }
  }

  if (rawItems.length === 0) {
    return { items: [], error: 'Model returned an empty items array.', retryReason: 'wrong_count' }
  }

  const validIds = new Set(transcript.map((seg) => seg.id))
  const idToStartMs = new Map(transcript.map((seg) => [seg.id, seg.startMs]))
  const idToEndMs = new Map(transcript.map((seg) => [seg.id, seg.endMs]))
  const idToText = new Map(transcript.map((seg) => [seg.id, seg.text]))
  const firstStartMs = transcript.length > 0 ? transcript[0].startMs : 0

  let items: ReplaceExtractedItemInput[] = []
  const skippedReasons: string[] = []

  for (const item of rawItems) {
    if (typeof item !== 'object' || item === null) {
      skippedReasons.push('non-object entry')
      continue
    }
    const obj = item as Record<string, unknown>

    const type = String(obj.type ?? '')
    const title = String(obj.title ?? '').trim()
    const content = String(obj.content ?? '').trim()
    const timestamp = typeof obj.timestamp === 'number' ? obj.timestamp : firstStartMs
    const segmentId = String(obj.segment_id ?? '')

    if (!VALID_TYPES.has(type)) {
      skippedReasons.push(`invalid type "${type}"`)
      continue
    }
    if (!title) {
      skippedReasons.push(`item with type "${type}" missing title`)
      continue
    }
    if (!content) {
      skippedReasons.push(`item "${title}" missing content`)
      continue
    }
    if (!segmentId || !validIds.has(segmentId)) {
      skippedReasons.push(`item "${title}" references unknown segment_id "${segmentId}"`)
      continue
    }

    items.push({
      type: type as ExtractedItemType,
      title,
      content,
      timestamp,
      citations: {
        ranges: [{
          segmentId,
          startMs: idToStartMs.get(segmentId) ?? timestamp,
          endMs: idToEndMs.get(segmentId) ?? timestamp,
          ...(idToText.has(segmentId) ? { text: idToText.get(segmentId) } : {}),
        }],
      },
    })
  }

  if (items.length === 0) {
    const reasonStr = skippedReasons.length > 0 ? ` Reasons: ${skippedReasons.join('; ')}` : ''
    return { items: [], error: `All model items were invalid.${reasonStr}`, retryReason: 'wrong_count' }
  }

  if (items.length > expected.max) {
    items = items.slice(0, expected.max)
  }

  const typeCounts = new Map<string, number>()
  for (const item of items) {
    typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1)
  }

  const missingTypes: string[] = []
  for (const t of VALID_TYPES) {
    const count = typeCounts.get(t) ?? 0
    if (count === 0) missingTypes.push(t)
  }

  if (expected.max <= 3) {
    const duplicatedTypes = [...VALID_TYPES]
      .map((t) => ({ t, count: typeCounts.get(t) ?? 0 }))
      .filter((x) => x.count > 1)
      .map((x) => `${x.t}×${x.count}`)
    if (missingTypes.length > 0 || duplicatedTypes.length > 0) {
      const parts: string[] = []
      if (missingTypes.length > 0) parts.push(`missing: ${missingTypes.join(', ')}`)
      if (duplicatedTypes.length > 0) parts.push(`duplicated: ${duplicatedTypes.join(', ')}`)
      return { items, error: `Expected exactly one of each type (quote, insight, key_moment). ${parts.join('; ')}.`, retryReason: 'wrong_count' }
    }
  } else {
    if (missingTypes.length > 0) {
      return { items, error: `Expected at least one of each type (quote, insight, key_moment). Missing: ${missingTypes.join(', ')}.`, retryReason: 'wrong_count' }
    }
  }

  if (items.length < expected.min) {
    return { items, error: `Expected ${expected.min}-${expected.max} items, got ${items.length}.`, retryReason: 'wrong_count' }
  }

  return { items }
}

function buildMockItems(transcript: TranscriptSeg[]): ReplaceExtractedItemInput[] {
  if (transcript.length === 0) return []
  const first = transcript[0]
  const mid = transcript[Math.floor(transcript.length / 2)]
  const last = transcript[transcript.length - 1]

  return [
    {
      type: 'quote',
      title: 'Highlighted quote',
      content: first.text,
      timestamp: first.startMs,
      citations: { ranges: [{ segmentId: first.id, startMs: first.startMs, endMs: first.endMs, text: first.text }] },
    },
    {
      type: 'insight',
      title: 'Key insight',
      content: `This segment discusses: ${mid.text.substring(0, 100)}${mid.text.length > 100 ? '...' : ''}`,
      timestamp: mid.startMs,
      citations: { ranges: [{ segmentId: mid.id, startMs: mid.startMs, endMs: mid.endMs, text: mid.text }] },
    },
    {
      type: 'key_moment',
      title: 'Turning point',
      content: `A key transition occurs around this moment: ${last.text.substring(0, 100)}${last.text.length > 100 ? '...' : ''}`,
      timestamp: last.startMs,
      citations: { ranges: [{ segmentId: last.id, startMs: last.startMs, endMs: last.endMs, text: last.text }] },
    },
  ]
}

function isRetryableEmptyContent(details: AnalysisProviderErrorDetails | undefined): boolean {
  if (!details) return false
  return details.emptyContent === true && details.hasReasoningContent === true
}

function isLengthExhaustionError(error: string, details: AnalysisProviderErrorDetails | undefined): boolean {
  if (details?.finishReason === 'length') return true
  const lower = error.toLowerCase()
  return lower.includes('exhausted') || lower.includes('max_completion_tokens') || lower.includes('max_tokens')
}

async function generateWithTimeout(input: AnalysisInput, stage: string): Promise<Awaited<ReturnType<ReturnType<typeof getAnalysisProvider>['generate']>>> {
  const provider = getAnalysisProvider()
  const timeoutPromise = new Promise<Awaited<ReturnType<typeof provider.generate>>>((resolve) => {
    const id = setTimeout(() => {
      clearTimeout(id)
      resolve({ success: false, error: `[${stage}] timed out after ${ANALYSIS_STAGE_TIMEOUT_MS}ms` })
    }, ANALYSIS_STAGE_TIMEOUT_MS)
  })
  return Promise.race([provider.generate(input), timeoutPromise])
}

export async function generateExtractedItems(projectId: string): Promise<GenerateResult> {
  console.log(`[generateExtractedItems] started projectId=${projectId}`)
  const project = await getMediaProjectById(projectId)
  if (!project) {
    return { success: false, error: `Project not found: ${projectId}` }
  }
  if (project.transcript.length === 0) {
    return { success: false, error: 'Cannot generate extracted items: project has no transcript segments' }
  }

  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'
  const itemRange = getItemCountRange(project.transcript)

  if (providerName === 'mock') {
    const items = buildMockItems(project.transcript)
    const replaceResult = await replaceProjectExtractedItems(projectId, items)
    return { success: true, count: replaceResult.insertedCount }
  }

  const useRepresentative = shouldUseRepresentativeContext(project.transcript)
  const contextResult = useRepresentative
    ? buildRepresentativeTranscriptContext(project.transcript, { maxSegments: REPRESENTATIVE_CONTEXT_MAX_SEGMENTS })
    : {
        segments: project.transcript,
        diagnostics: {
          totalSegments: project.transcript.length,
          selectedSegments: project.transcript.length,
          durationMs: getTranscriptDurationMs(project.transcript),
          approxChars: project.transcript.reduce((sum, s) => sum + s.text.length, 0),
          approxTokens: Math.max(1, Math.round(project.transcript.reduce((sum, s) => sum + s.text.length, 0) / 4)),
        },
      }

  if (process.env.NODE_ENV !== 'production') {
    console.log(
      `[generateExtractedItems] stage=context provider=${providerName} mode=${useRepresentative ? 'representative' : 'full'} totalSegments=${contextResult.diagnostics.totalSegments} selectedSegments=${contextResult.diagnostics.selectedSegments} durationMs=${contextResult.diagnostics.durationMs} estTokens=${contextResult.diagnostics.approxTokens} outputBudget=${getCappedMaxTokens(extractedItemsProfile)} targetItems=${itemRange.target}`,
    )
  }

  const firstResult = await generateWithTimeout(
    buildAnalysisInput(extractedItemsProfile, {
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: buildLlamaPrompt(contextResult.segments, itemRange),
    }),
    'extracted-items:first-pass',
  )

  let finalResult = firstResult
  if (!firstResult.success && (isRetryableEmptyContent(firstResult.details) || isLengthExhaustionError(firstResult.error, firstResult.details))) {
    const retryPrompt = isLengthExhaustionError(firstResult.error, firstResult.details)
      ? buildRepairPrompt(contextResult.segments, itemRange)
      : buildReasoningRetryPrompt(contextResult.segments, itemRange)

    const retryResult = await generateWithTimeout(
      buildRetryAnalysisInput(extractedItemsProfile, {
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: retryPrompt,
      }),
      'extracted-items:retry',
    )

    if (retryResult.success) {
      finalResult = retryResult
    } else {
      return { success: false, error: `Analysis provider failed: ${retryResult.error}` }
    }
  }

  if (!finalResult.success) {
    return { success: false, error: `Analysis provider failed: ${finalResult.error}` }
  }

  const parsed = parseExtractedItemsModelOutput(finalResult.text, contextResult.segments, itemRange)
  let items = parsed.items

  if (items.length === 0 || parsed.error) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[generateExtractedItems] stage=parse retryReason=${parsed.retryReason ?? 'none'} error=${parsed.error ?? 'none'}`)
    }

    const repairResult = await generateWithTimeout(
      buildRetryAnalysisInput(extractedItemsProfile, {
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildRepairPrompt(contextResult.segments, itemRange),
      }),
      'extracted-items:repair',
    )

    if (!repairResult.success) {
      return { success: false, error: `Analysis provider failed on repair attempt: ${repairResult.error}` }
    }

    const repairParsed = parseExtractedItemsModelOutput(repairResult.text, contextResult.segments, itemRange)
    if (repairParsed.items.length === 0) {
      return { success: false, error: repairParsed.error ?? 'Repair attempt also failed to parse model output.' }
    }
    items = repairParsed.items
  }

  try {
    const replaceResult = await replaceProjectExtractedItems(projectId, items)
    return { success: true, count: replaceResult.insertedCount }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save extracted items'
    return { success: false, error: message }
  }
}

export {
  extractJsonStr,
  findBalancedJson,
  parseExtractedItemsModelOutput,
  getItemCountRange,
  shouldUseRepresentativeContext,
}
