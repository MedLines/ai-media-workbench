import { getMediaProjectById } from '@/db/queries/get-media-project'
import { replaceProjectChapters } from '@/db/queries/update-chapters'
import type { ReplaceChapterInput } from '@/db/queries/update-chapters'
import { getAnalysisProvider } from '@/lib/server/analysis/get-analysis-provider'
import type { AnalysisProviderErrorDetails } from '@/lib/server/analysis/types'
import { extractJsonStr } from '@/lib/server/generate-extracted-items'

interface GenerateChaptersResult {
  success: true
  count: number
}

interface GenerateChaptersError {
  success: false
  error: string
}

type GenerateResult = GenerateChaptersResult | GenerateChaptersError

const ANALYSIS_MAX_TOKENS = parseInt(process.env.ANALYSIS_MAX_TOKENS ?? '2048', 10)
const MAX_TOKENS_CAP = 6144
const MAX_CHAPTERS = 6

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

function acceptableChapterRange(transcript: TranscriptSeg[]): { min: number; max: number } {
  const lastEndMs = transcript.length > 0 ? transcript[transcript.length - 1].endMs : 0
  const durationSec = lastEndMs / 1000

  if (durationSec < 120) return { min: 1, max: 3 }
  if (durationSec < 300) return { min: 1, max: 4 }
  if (durationSec < 600) return { min: 2, max: 5 }
  return { min: 2, max: MAX_CHAPTERS }
}

const SYSTEM_PROMPT = `You are a precise transcript analysis assistant. You divide transcripts into chapters that represent real topic shifts.

CRITICAL RULES:
- Do NOT think step by step.
- Do NOT include reasoning or explanations.
- Do NOT output any thinking, chain-of-thought, or internal monologue.
- Return ONLY a valid JSON object. No markdown, no code fences, no commentary.
- The JSON object must have a "chapters" array.
- Do NOT return a bare array. Do NOT return a single chapter object.
- The number of chapters should match the transcript length. Short or single-topic recordings may need only 1 chapter. Longer recordings with clear topic shifts may need 3-6.
- Do NOT invent extra chapters just to reach a fixed count.
/no_think`

const JSON_EXAMPLE = `{"chapters":[{"title":"Introduction","summary":"The speakers introduce the topic.","startMs":0,"endMs":15000},{"title":"Main discussion","summary":"They explore the core arguments.","startMs":15000,"endMs":45000},{"title":"Conclusion","summary":"Key takeaways and final thoughts.","startMs":45000,"endMs":60000}]}`

function buildLlamaPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  const lastEndMs = transcript.length > 0 ? transcript[transcript.length - 1].endMs : 0
  const range = acceptableChapterRange(transcript)

  const countGuidance = range.min === 1
    ? `${range.min}-${range.max} chapters (short transcripts may only need 1 chapter)`
    : `${range.min}-${range.max} chapters`

  return `Divide this transcript into ${countGuidance} that cover most or all of the audio. Each chapter should represent a real topic shift. Short or single-topic audio can be a single chapter. Return ONLY a valid JSON object with a "chapters" array.

Required shape:
${JSON_EXAMPLE}

Rules:
- Return an object with a "chapters" array.
- The number of chapters should reflect actual topic shifts, not a fixed count.
- Each chapter has: title (short, specific), summary (1 sentence), startMs (milliseconds), endMs (milliseconds).
- startMs and endMs must use timestamps from the transcript segments.
- endMs must be greater than startMs.
- Chapters must be ordered by startMs.
- Chapters should cover most or all of the audio from 0ms to ${lastEndMs}ms.
- The first chapter should start at 0ms or the first segment's startMs.
- The last chapter should end near ${lastEndMs}ms.
- Do NOT create extracted items, quotes, insights, or key moments. Only chapters.

Do NOT return a single chapter object. Do NOT return a bare array. Return ONLY the JSON object. No thinking. /no_think

Transcript:
${transcriptText}`
}

function buildRepairPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  const lastEndMs = transcript.length > 0 ? transcript[transcript.length - 1].endMs : 0
  const range = acceptableChapterRange(transcript)

  return `[ERROR: Your previous response did not match the required format. You must return ONLY a valid JSON object with a "chapters" array. Do NOT return a bare array. Do NOT return a single chapter object. Do NOT include markdown, prose, comments, or reasoning.]

Return ONLY this shape:
${JSON_EXAMPLE}

Now divide this transcript into ${range.min}-${range.max} chapters (from 0ms to ${lastEndMs}ms). Each chapter: title, summary (1 sentence), startMs, endMs (> startMs). Use timestamps from the transcript. /no_think

Transcript:
${transcriptText}`
}

function buildReasoningRetryPrompt(transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  const range = acceptableChapterRange(transcript)

  return `[IMPORTANT: Your previous response produced only reasoning/thinking content with no final answer. You MUST output ONLY the JSON object below. No reasoning. No thinking. No explanation. Return ONLY {"chapters": [...]} /no_think]

Return ONLY a JSON object with a "chapters" array of ${range.min}-${range.max} chapters from this transcript. No thinking. No explanation. /no_think

Fields per chapter: title (short), summary (1 sentence), startMs (ms), endMs (ms > startMs).

JSON object with "chapters" array:

Transcript:
${transcriptText}`
}

interface ParsedOutput {
  chapters: ReplaceChapterInput[]
  error?: string
  retryReason?: 'single_object' | 'wrong_count' | 'malformed_json' | 'unknown_format' | 'ordering'
}

function parseChaptersModelOutput(
  text: string,
  transcript: TranscriptSeg[],
): ParsedOutput {
  const jsonStr = extractJsonStr(text)
  if (!jsonStr) {
    return { chapters: [], error: `Model output does not contain valid JSON. Output starts with: ${text.substring(0, 200)}`, retryReason: 'unknown_format' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { chapters: [], error: `JSON parse error: ${msg}. Output starts with: ${jsonStr.substring(0, 200)}`, retryReason: 'malformed_json' }
  }

  let rawChapters: unknown[]

  if (typeof parsed === 'object' && parsed !== null && 'chapters' in parsed && Array.isArray((parsed as Record<string, unknown>).chapters)) {
    rawChapters = (parsed as Record<string, unknown>).chapters as unknown[]
  } else if (Array.isArray(parsed)) {
    rawChapters = parsed
  } else if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && !('chapters' in parsed)) {
    return { chapters: [], error: 'Model returned a single chapter object instead of {"chapters": [...]}. Must return a chapters array.', retryReason: 'single_object' }
  } else {
    return { chapters: [], error: 'Model output is not a recognized JSON format (expected {"chapters": [...]}).', retryReason: 'unknown_format' }
  }

  if (rawChapters.length === 0) {
    return { chapters: [], error: 'Model returned an empty chapters array.', retryReason: 'wrong_count' }
  }

  const firstStartMs = transcript.length > 0 ? transcript[0].startMs : 0
  const lastEndMs = transcript.length > 0 ? transcript[transcript.length - 1].endMs : 0

  let chapters: ReplaceChapterInput[] = []
  const skippedReasons: string[] = []

  for (const ch of rawChapters) {
    if (typeof ch !== 'object' || ch === null) {
      skippedReasons.push('non-object entry')
      continue
    }
    const obj = ch as Record<string, unknown>

    const title = String(obj.title ?? '').trim()
    const summary = String(obj.summary ?? '').trim()
    const startMs = typeof obj.startMs === 'number' ? obj.startMs : NaN
    const endMs = typeof obj.endMs === 'number' ? obj.endMs : NaN

    if (!title) {
      skippedReasons.push('chapter missing title')
      continue
    }
    if (!summary) {
      skippedReasons.push(`chapter "${title}" missing summary`)
      continue
    }
    if (isNaN(startMs)) {
      skippedReasons.push(`chapter "${title}" missing startMs`)
      continue
    }
    if (isNaN(endMs)) {
      skippedReasons.push(`chapter "${title}" missing endMs`)
      continue
    }
    if (endMs <= startMs) {
      skippedReasons.push(`chapter "${title}" has endMs (${endMs}) <= startMs (${startMs})`)
      continue
    }

    chapters.push({ title, summary, startMs, endMs })
  }

  if (chapters.length === 0) {
    const reasonStr = skippedReasons.length > 0 ? ` Reasons: ${skippedReasons.join('; ')}` : ''
    return { chapters: [], error: `All model chapters were invalid.${reasonStr}`, retryReason: 'wrong_count' }
  }

  chapters.sort((a, b) => a.startMs - b.startMs)

  if (chapters.length > MAX_CHAPTERS) {
    chapters = chapters.slice(0, MAX_CHAPTERS)
  }

  const range = acceptableChapterRange(transcript)

  if (chapters.length < range.min) {
    const parts: string[] = []
    parts.push(`expected ${range.min}-${range.max} chapters for this transcript duration, got ${chapters.length}`)
    if (skippedReasons.length > 0) parts.push(`skipped: ${skippedReasons.join('; ')}`)
    return { chapters, error: parts.join('. ') + '.', retryReason: 'wrong_count' }
  }

  for (let i = 1; i < chapters.length; i++) {
    if (chapters[i].startMs < chapters[i - 1].startMs) {
      return { chapters, error: 'Chapters are not ordered by startMs after sort.', retryReason: 'ordering' }
    }
  }

  if (firstStartMs !== 0 || lastEndMs > 0) {
    const firstChapterStart = chapters[0].startMs
    const lastChapterEnd = chapters[chapters.length - 1].endMs
    const gapThreshold = Math.max(5000, lastEndMs * 0.05)
    if (firstChapterStart > firstStartMs + gapThreshold) {
      if (chapters.length < MAX_CHAPTERS) {
        chapters.unshift({ title: 'Opening', summary: 'The conversation begins.', startMs: firstStartMs, endMs: firstChapterStart })
      }
    }
    if (lastChapterEnd < lastEndMs - gapThreshold) {
      if (chapters.length < MAX_CHAPTERS) {
        chapters.push({ title: 'Closing', summary: 'Final remarks and wrap-up.', startMs: lastChapterEnd, endMs: lastEndMs })
      }
    }
  }

  return { chapters }
}

function buildMockChapters(
  projectId: string,
  transcript: TranscriptSeg[],
): ReplaceChapterInput[] {
  if (transcript.length === 0) return []

  const lastEndMs = transcript[transcript.length - 1].endMs
  const range = acceptableChapterRange(transcript)

  if (transcript.length < 3 || range.min === 1) {
    if (range.max <= 2) {
      return [{
        title: 'Full recording',
        summary: 'The entire segment of the recording.',
        startMs: transcript[0].startMs,
        endMs: lastEndMs,
      }]
    }
  }

  const chapterCount = Math.min(range.max, Math.max(range.min, transcript.length < 6 ? 2 : 3))
  const segmentPerChapter = Math.floor(transcript.length / chapterCount)
  const chapters: ReplaceChapterInput[] = []

  for (let i = 0; i < chapterCount; i++) {
    const startSegIdx = i * segmentPerChapter
    const endSegIdx = i === chapterCount - 1 ? transcript.length - 1 : (i + 1) * segmentPerChapter - 1
    const isLast = i === chapterCount - 1

    chapters.push({
      title: i === 0 ? 'Opening' : isLast ? 'Closing' : `Part ${i + 1}`,
      summary: i === 0 ? 'Introduction and early discussion.' : isLast ? 'Summary and final thoughts.' : 'Continuing the discussion.',
      startMs: transcript[startSegIdx].startMs,
      endMs: transcript[endSegIdx].endMs,
    })
  }

  return chapters
}

function isRetryableEmptyContent(details: AnalysisProviderErrorDetails | undefined): boolean {
  if (!details) return false
  return details.emptyContent === true && details.hasReasoningContent === true
}

export async function generateChapters(projectId: string): Promise<GenerateResult> {
  const project = await getMediaProjectById(projectId)
  if (!project) {
    return { success: false, error: `Project not found: ${projectId}` }
  }

  if (project.transcript.length === 0) {
    return { success: false, error: 'Cannot generate chapters: project has no transcript segments' }
  }

  const provider = getAnalysisProvider()
  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'

  let chapterInputs: ReplaceChapterInput[]

  if (providerName === 'mock') {
    chapterInputs = buildMockChapters(projectId, project.transcript)
  } else {
    const maxTokens = Math.min(ANALYSIS_MAX_TOKENS, MAX_TOKENS_CAP)
    const range = acceptableChapterRange(project.transcript)

    const result = await provider.generate({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: buildLlamaPrompt(project.transcript),
      temperature: 0.1,
      maxTokens,
      responseMode: 'json',
    })

    let finalResult = result

    if (!result.success && isRetryableEmptyContent(result.details)) {
      console.log('[generateChapters] First attempt returned reasoning-only content. Retrying with stronger no-thinking prompt.')
      const retryMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

      const retryResult = await provider.generate({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildReasoningRetryPrompt(project.transcript),
        temperature: 0.1,
        maxTokens: retryMaxTokens,
        responseMode: 'json',
      })

      if (retryResult.success) {
        finalResult = retryResult
      } else {
        return { success: false, error: result.error }
      }
    }

    if (!finalResult.success) {
      return { success: false, error: `Analysis provider failed: ${finalResult.error}` }
    }

    const parsed = parseChaptersModelOutput(finalResult.text, project.transcript)

    if (parsed.chapters.length === 0 && parsed.error) {
      if (parsed.retryReason) {
        console.log(`[generateChapters] Parse error (${parsed.retryReason}): ${parsed.error}. Retrying with repair prompt.`)
        const repairMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

        const repairResult = await provider.generate({
          systemPrompt: SYSTEM_PROMPT,
          userPrompt: buildRepairPrompt(project.transcript),
          temperature: 0.1,
          maxTokens: repairMaxTokens,
          responseMode: 'json',
        })

        if (repairResult.success) {
          const repairParsed = parseChaptersModelOutput(repairResult.text, project.transcript)
          if (repairParsed.chapters.length >= range.min) {
            chapterInputs = repairParsed.chapters
            try {
              const replaceResult = await replaceProjectChapters(projectId, chapterInputs)
              return { success: true, count: replaceResult.insertedCount }
            } catch (err) {
              const message = err instanceof Error ? err.message : 'Failed to save chapters'
              return { success: false, error: message }
            }
          }
          return { success: false, error: repairParsed.error ?? 'Repair attempt also failed to produce valid chapters.' }
        }
        return { success: false, error: `Analysis provider failed on repair attempt: ${repairResult.error}` }
      }
      return { success: false, error: parsed.error }
    }

    if (parsed.chapters.length > 0 && parsed.chapters.length < range.min && parsed.error) {
      if (parsed.retryReason) {
        console.log(`[generateChapters] Chapter count too low (${parsed.chapters.length} < ${range.min}): ${parsed.error}. Retrying with repair prompt.`)
        const repairMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

        const repairResult = await provider.generate({
          systemPrompt: SYSTEM_PROMPT,
          userPrompt: buildRepairPrompt(project.transcript),
          temperature: 0.1,
          maxTokens: repairMaxTokens,
          responseMode: 'json',
        })

        if (repairResult.success) {
          const repairParsed = parseChaptersModelOutput(repairResult.text, project.transcript)
          if (repairParsed.chapters.length >= range.min) {
            chapterInputs = repairParsed.chapters
            try {
              const replaceResult = await replaceProjectChapters(projectId, chapterInputs)
              return { success: true, count: replaceResult.insertedCount }
            } catch (err) {
              const message = err instanceof Error ? err.message : 'Failed to save chapters'
              return { success: false, error: message }
            }
          }
          return { success: false, error: repairParsed.error ?? `Repair attempt produced ${repairParsed.chapters.length} chapters, need at least ${range.min}.` }
        }
        return { success: false, error: `Analysis provider failed on repair attempt: ${repairResult.error}` }
      }
      return { success: false, error: parsed.error }
    }

    chapterInputs = parsed.chapters
  }

  try {
    const replaceResult = await replaceProjectChapters(projectId, chapterInputs)
    return { success: true, count: replaceResult.insertedCount }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save chapters'
    return { success: false, error: message }
  }
}

export { parseChaptersModelOutput, acceptableChapterRange }