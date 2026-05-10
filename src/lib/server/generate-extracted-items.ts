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

const VALID_TYPES = new Set<string>(['quote', 'insight', 'chapter'])

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

const SYSTEM_PROMPT = `You are a precise transcript analysis assistant. You extract structured items from transcripts.

CRITICAL RULES:
- Do NOT think step by step.
- Do NOT include reasoning or explanations.
- Do NOT output any thinking, chain-of-thought, or internal monologue.
- Return ONLY the final JSON array. No markdown, no code fences, no commentary.
- The response must start with "[" and end with "]".
/no_think`

function buildLlamaPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 80)
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `Extract exactly 3 items from this transcript. Return ONLY a JSON array — no thinking, no explanation, no markdown.

Items to extract:
1. One "quote" — the most memorable or important statement
2. One "insight" — a key idea or takeaway
3. One "chapter" — a natural section or topic boundary

Each item must have:
- type: "quote" | "insight" | "chapter"
- title: short title (5-10 words)
- content: 1-2 sentence description
- timestamp: start time in milliseconds from the relevant segment
- segment_id: the id of the most relevant transcript segment (must be an id from the transcript below)

Use ONLY segment ids and timestamps present in the transcript. Do NOT invent segment ids.

JSON only. Start with [ end with ]. No thinking. /no_think

Transcript:
${transcriptText}`
}

function buildRetryPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 80)
    .map((seg, i) => `[${i}] id=${seg.id} ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `[IMPORTANT: Your previous response produced only reasoning/thinking content with no final answer. You MUST output only the JSON array below. No reasoning. No thinking. No explanation.]

Return ONLY a JSON array of 3 extracted items from this transcript. No thinking. No explanation. /no_think

Item types: one "quote", one "insight", one "chapter".
Fields: type, title, content, timestamp (ms), segment_id (must match a transcript id below).

JSON response starts with [ and ends with ].

Transcript:
${transcriptText}`
}

function extractJsonArray(text: string): string | null {
  const trimmed = text.trim()

  const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)```/)
  if (fenceMatch) {
    const inner = fenceMatch[1].trim()
    if (inner.startsWith('[')) return inner
  }

  const bracketMatch = trimmed.match(/(\[[\s\S]*])/)
  if (bracketMatch) return bracketMatch[1]

  return null
}

function parseModelItems(
  text: string,
  transcript: TranscriptSeg[],
): { items: ReplaceExtractedItemInput[] } | { error: string } {
  const jsonStr = extractJsonArray(text)
  if (!jsonStr) {
    return { error: `Model output does not contain a JSON array. Output starts with: ${text.substring(0, 200)}` }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { error: `JSON parse error: ${msg}. Output starts with: ${jsonStr.substring(0, 200)}` }
  }

  if (!Array.isArray(parsed)) {
    return { error: 'Model output is not a JSON array.' }
  }

  if (parsed.length === 0) {
    return { error: 'Model returned an empty array.' }
  }

  const validIds = new Set(transcript.map((seg) => seg.id))
  const idToStartMs = new Map(transcript.map((seg) => [seg.id, seg.startMs]))
  const idToEndMs = new Map(transcript.map((seg) => [seg.id, seg.endMs]))
  const idToText = new Map(transcript.map((seg) => [seg.id, seg.text]))
  const firstStartMs = transcript.length > 0 ? transcript[0].startMs : 0

  const items: ReplaceExtractedItemInput[] = []
  const skippedReasons: string[] = []

  for (const item of parsed) {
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
    return { error: `All model items were invalid.${reasonStr}` }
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

  const chapterItem: ReplaceExtractedItemInput = {
    type: 'chapter',
    title: 'Opening',
    content: `The episode begins with: ${first.text.substring(0, 60)}${first.text.length > 60 ? '...' : ''}`,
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
    ? [quoteItem, insightItem, chapterItem]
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
        userPrompt: buildRetryPrompt(project.transcript),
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

    const parsed = parseModelItems(finalResult.text, project.transcript)
    if ('error' in parsed) {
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

export { extractJsonArray, parseModelItems }