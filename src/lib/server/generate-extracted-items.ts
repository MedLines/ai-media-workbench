import { getMediaProjectById } from '@/db/queries/get-media-project'
import { replaceProjectExtractedItems } from '@/db/queries/update-extracted-items'
import { getAnalysisProvider } from '@/lib/server/analysis/get-analysis-provider'
import type { AnalysisProviderErrorDetails } from '@/lib/server/analysis/types'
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

const ANALYSIS_MAX_TOKENS = parseInt(process.env.ANALYSIS_MAX_TOKENS ?? '2048', 10)
const MAX_TOKENS_CAP = 6144

const VALID_TYPES = new Set<string>(['quote', 'insight', 'key_moment'])
const EXPECTED_ITEM_COUNT = 3

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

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

function buildLlamaPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 80)
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `Extract exactly 3 items from this transcript. Return ONLY a valid JSON object with an "items" array.

Required shape:
${JSON_EXAMPLE}

Rules:
- Return an object with an "items" array containing exactly 3 items.
- Item types: one "quote", one "insight", one "key_moment".
- Each item must have: type, title, content, timestamp (ms), segment_id.
- segment_id must be one of the ids from the transcript below. Do NOT invent ids.
- timestamp must be a number in milliseconds from the relevant segment.

Do NOT return a single item. Do NOT return a bare array. Return ONLY the JSON object. No thinking. /no_think

Transcript:
${transcriptText}`
}

function buildRepairPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 80)
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `[ERROR: Your previous response did not match the required format. You must return ONLY a valid JSON object with an "items" array. The items array must contain exactly 3 objects. Do NOT return a bare array. Do NOT return a single item. Do NOT include markdown, prose, comments, or reasoning.]

Return ONLY this shape:
${JSON_EXAMPLE}

Now extract exactly 3 items from the transcript. One "quote", one "insight", one "key_moment". Use only segment ids from the transcript. /no_think

Transcript:
${transcriptText}`
}

function buildReasoningRetryPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 80)
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `[IMPORTANT: Your previous response produced only reasoning/thinking content with no final answer. You MUST output ONLY the JSON object below. No reasoning. No thinking. No explanation. Return ONLY {"items": [...]} /no_think]

Return ONLY a JSON object with an "items" array of 3 extracted items from this transcript. No thinking. No explanation. /no_think

Item types: one "quote", one "insight", one "key_moment".
Fields: type, title, content, timestamp (ms), segment_id (must match a transcript id below).

JSON object with "items" array:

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

  // Prefer extracting { ... } (canonical shape) from the leftmost position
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

  // Fallback: try whichever is available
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
    return { items: [], error: 'Model returned a single item object instead of {"items": [...]}. Must return exactly 3 items in an "items" array.', retryReason: 'single_object' }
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
    if (segmentId && !validIds.has(segmentId)) {
      skippedReasons.push(`item "${title}" references unknown segment_id "${segmentId}"`)
      continue
    }

    const resolvedSegmentId = segmentId || transcript[0]?.id || ''
    if (!resolvedSegmentId) {
      skippedReasons.push(`item "${title}" has no resolvable segment_id`)
      continue
    }

    items.push({
      type: type as ExtractedItemType,
      title,
      content,
      timestamp,
      citations: {
        ranges: [{
          segmentId: resolvedSegmentId,
          startMs: idToStartMs.get(resolvedSegmentId) ?? timestamp,
          endMs: idToEndMs.get(resolvedSegmentId) ?? timestamp,
          ...(idToText.has(resolvedSegmentId) ? { text: idToText.get(resolvedSegmentId) } : {}),
        }],
      },
    })
  }

  if (items.length === 0) {
    const reasonStr = skippedReasons.length > 0 ? ` Reasons: ${skippedReasons.join('; ')}` : ''
    return { items: [], error: `All model items were invalid.${reasonStr}`, retryReason: 'wrong_count' }
  }

  if (items.length > EXPECTED_ITEM_COUNT) {
    items = items.slice(0, EXPECTED_ITEM_COUNT)
  }

  const typeCounts = new Map<string, number>()
  for (const item of items) {
    typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1)
  }
  const missingTypes: string[] = []
  const duplicatedTypes: string[] = []
  for (const t of VALID_TYPES) {
    const count = typeCounts.get(t) ?? 0
    if (count === 0) missingTypes.push(t)
    if (count > 1) duplicatedTypes.push(`${t}×${count}`)
  }
  if (missingTypes.length > 0 || duplicatedTypes.length > 0) {
    const parts: string[] = []
    if (missingTypes.length > 0) parts.push(`missing: ${missingTypes.join(', ')}`)
    if (duplicatedTypes.length > 0) parts.push(`duplicated: ${duplicatedTypes.join(', ')}`)
    return { items, error: `Expected exactly one of each type (quote, insight, key_moment). ${parts.join('; ')}.`, retryReason: 'wrong_count' }
  }

  if (items.length < EXPECTED_ITEM_COUNT) {
    return { items, error: `Expected ${EXPECTED_ITEM_COUNT} items, got ${items.length}.`, retryReason: 'wrong_count' }
  }

  return { items }
}

function buildMockItems(
  projectId: string,
  transcript: TranscriptSeg[],
): ReplaceExtractedItemInput[] {
  if (transcript.length === 0) return []

  const first = transcript[0]
  const mid = transcript[Math.floor(transcript.length / 2)]

  const quoteItem: ReplaceExtractedItemInput = {
    type: 'quote',
    title: 'Highlighted quote',
    content: first.text,
    timestamp: first.startMs,
    citations: {
      ranges: [{
        segmentId: first.id,
        startMs: first.startMs,
        endMs: first.endMs,
        text: first.text,
      }],
    },
  }

  const insightItem: ReplaceExtractedItemInput = {
    type: 'insight',
    title: 'Key insight',
    content: `This segment discusses: ${mid.text.substring(0, 80)}${mid.text.length > 80 ? '...' : ''}`,
    timestamp: mid.startMs,
    citations: {
      ranges: [{
        segmentId: mid.id,
        startMs: mid.startMs,
        endMs: mid.endMs,
        text: mid.text,
      }],
    },
  }

  const keyMomentItem: ReplaceExtractedItemInput = {
    type: 'key_moment',
    title: 'Turning point',
    content: `The conversation shifts at this point: ${first.text.substring(0, 60)}${first.text.length > 60 ? '...' : ''}`,
    timestamp: first.startMs,
    citations: {
      ranges: [{
        segmentId: first.id,
        startMs: first.startMs,
        endMs: mid.endMs,
      }],
    },
  }

  return transcript.length >= 3
    ? [quoteItem, insightItem, keyMomentItem]
    : transcript.length >= 2
      ? [quoteItem, insightItem]
      : [quoteItem]
}

function isRetryableEmptyContent(details: AnalysisProviderErrorDetails | undefined): boolean {
  if (!details) return false
  return details.emptyContent === true && details.hasReasoningContent === true
}

export async function generateExtractedItems(projectId: string): Promise<GenerateResult> {
  const project = await getMediaProjectById(projectId)
  if (!project) {
    return { success: false, error: `Project not found: ${projectId}` }
  }

  if (project.transcript.length === 0) {
    return { success: false, error: 'Cannot generate extracted items: project has no transcript segments' }
  }

  const provider = getAnalysisProvider()
  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'

  let items: ReplaceExtractedItemInput[]

  if (providerName === 'mock') {
    items = buildMockItems(projectId, project.transcript)
  } else {
    const maxTokens = Math.min(ANALYSIS_MAX_TOKENS, MAX_TOKENS_CAP)

    const result = await provider.generate({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: buildLlamaPrompt(project.transcript),
      temperature: 0.2,
      maxTokens,
      responseMode: 'json',
    })

    let finalResult = result

    if (!result.success && isRetryableEmptyContent(result.details)) {
      console.log('[generateExtractedItems] First attempt returned reasoning-only content. Retrying with stronger no-thinking prompt.')
      const retryMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

      const retryResult = await provider.generate({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildReasoningRetryPrompt(project.transcript),
        temperature: 0.2,
        maxTokens: retryMaxTokens,
        responseMode: 'json',
      })

      if (retryResult.success) {
        finalResult = retryResult
      } else {
        return {
          success: false,
          error: result.error,
        }
      }
    }

    if (!finalResult.success) {
      return { success: false, error: `Analysis provider failed: ${finalResult.error}` }
    }

    const parsed = parseExtractedItemsModelOutput(finalResult.text, project.transcript)

    if (parsed.items.length === 0 && parsed.error) {
      if (parsed.retryReason) {
        console.log(`[generateExtractedItems] Parse error (${parsed.retryReason}): ${parsed.error}. Retrying with repair prompt.`)
        const repairMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

        const repairResult = await provider.generate({
          systemPrompt: SYSTEM_PROMPT,
          userPrompt: buildRepairPrompt(project.transcript),
          temperature: 0.2,
          maxTokens: repairMaxTokens,
          responseMode: 'json',
        })

        if (repairResult.success) {
          const repairParsed = parseExtractedItemsModelOutput(repairResult.text, project.transcript)
          if (repairParsed.items.length > 0) {
            items = repairParsed.items
            try {
              const replaceResult = await replaceProjectExtractedItems(projectId, items)
              return { success: true, count: replaceResult.insertedCount }
            } catch (err) {
              const message = err instanceof Error ? err.message : 'Failed to save extracted items'
              return { success: false, error: message }
            }
          }
          return { success: false, error: repairParsed.error ?? 'Repair attempt also failed to parse model output.' }
        }
        return { success: false, error: `Analysis provider failed on repair attempt: ${repairResult.error}` }
      }
      return { success: false, error: parsed.error }
    }

    items = parsed.items
  }

  try {
    const replaceResult = await replaceProjectExtractedItems(projectId, items)
    return { success: true, count: replaceResult.insertedCount }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save extracted items'
    return { success: false, error: message }
  }
}

export { extractJsonStr, findBalancedJson, parseExtractedItemsModelOutput }