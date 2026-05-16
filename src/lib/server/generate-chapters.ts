import { getMediaProjectById } from '@/db/queries/get-media-project'
import { replaceProjectChapters } from '@/db/queries/update-chapters'
import type { ReplaceChapterInput } from '@/db/queries/update-chapters'
import { getAnalysisProvider } from '@/lib/server/analysis/get-analysis-provider'
import type { AnalysisInput, AnalysisProviderErrorDetails } from '@/lib/server/analysis/types'
import { buildAnalysisInput, buildRetryAnalysisInput, getCappedMaxTokens, getTaskProfile } from '@/lib/server/analysis/task-profiles'
import { buildRepresentativeTranscriptContext } from '@/lib/server/context/build-representative-transcript-context'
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

const chaptersProfile = getTaskProfile('chapters')
const LONG_TRANSCRIPT_DURATION_THRESHOLD_MS = 10 * 60 * 1000
const LONG_TRANSCRIPT_SEGMENT_THRESHOLD = 180
const REPRESENTATIVE_CONTEXT_MAX_SEGMENTS = 140
const ANALYSIS_STAGE_TIMEOUT_MS = parseInt(process.env.ANALYSIS_STAGE_TIMEOUT_MS ?? '120000', 10)

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

interface ChapterRange {
  min: number
  max: number
}

function getTranscriptDurationMs(transcript: TranscriptSeg[]): number {
  if (transcript.length === 0) return 0
  return Math.max(0, transcript[transcript.length - 1].endMs - transcript[0].startMs)
}

function acceptableChapterRange(transcript: TranscriptSeg[]): ChapterRange {
  const durationSec = getTranscriptDurationMs(transcript) / 1000
  if (durationSec < 120) return { min: 1, max: 3 }
  if (durationSec < 300) return { min: 1, max: 4 }
  if (durationSec < 600) return { min: 2, max: 5 }
  if (durationSec < 1800) return { min: 3, max: 8 }
  return { min: 4, max: 10 }
}

function shouldUseRepresentativeContext(transcript: TranscriptSeg[]): boolean {
  return transcript.length >= LONG_TRANSCRIPT_SEGMENT_THRESHOLD
    || getTranscriptDurationMs(transcript) >= LONG_TRANSCRIPT_DURATION_THRESHOLD_MS
}

const SYSTEM_PROMPT = `You are a precise transcript analysis assistant. You divide transcripts into chapters that represent real topic shifts.

CRITICAL RULES:
- Do NOT think step by step.
- Do NOT include reasoning or explanations.
- Do NOT output any thinking, chain-of-thought, or internal monologue.
- Return ONLY a valid JSON object. No markdown, no code fences, no commentary.
- The JSON object must have a "chapters" array.
- Do NOT return a bare array. Do NOT return a single chapter object.
- Do NOT invent extra chapters just to reach a fixed count.
/no_think`

const JSON_EXAMPLE = `{"chapters":[{"title":"Introduction","summary":"The speakers introduce the topic.","startMs":0,"endMs":15000},{"title":"Main discussion","summary":"They explore the core arguments.","startMs":15000,"endMs":45000},{"title":"Conclusion","summary":"Key takeaways and final thoughts.","startMs":45000,"endMs":60000}]}`

function buildChaptersPrompt(transcript: TranscriptSeg[], range: ChapterRange): string {
  const transcriptText = transcript
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  const lastEndMs = transcript.length > 0 ? transcript[transcript.length - 1].endMs : 0
  const guidance = range.min === 1
    ? `${range.min}-${range.max} chapters (short or single-topic content may only need 1 chapter)`
    : `${range.min}-${range.max} chapters`

  return `Divide this transcript into ${guidance}. Return ONLY a valid JSON object with a "chapters" array.

Required shape:
${JSON_EXAMPLE}

Rules:
- Return an object with a "chapters" array.
- The number of chapters should reflect real topic shifts.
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

function buildRepairPrompt(transcript: TranscriptSeg[], range: ChapterRange): string {
  const transcriptText = transcript
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  const lastEndMs = transcript.length > 0 ? transcript[transcript.length - 1].endMs : 0

  return `[ERROR: Your previous response did not match the required format. You must return ONLY a valid JSON object with a "chapters" array. Do NOT return a bare array. Do NOT return a single chapter object. Do NOT include markdown, prose, comments, or reasoning.]

Return ONLY this shape:
${JSON_EXAMPLE}

Now divide this transcript into ${range.min}-${range.max} chapters (from 0ms to ${lastEndMs}ms). Each chapter: title, summary (1 sentence), startMs, endMs (> startMs). Use timestamps from the transcript. /no_think

Transcript:
${transcriptText}`
}

function buildReasoningRetryPrompt(transcript: TranscriptSeg[], range: ChapterRange): string {
  const transcriptText = transcript
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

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
  diagnostics: {
    rawParsedCount: number
    validChapterCount: number
    finalChapterCount: number
    rejectionReasons: string[]
  }
}

function getAnalysisModelName(providerName: string): string | null {
  if (providerName === 'openai') {
    return process.env.OPENAI_MODEL ?? 'gpt-4o-mini'
  }
  if (providerName === 'llama-cpp') {
    return process.env.LLAMA_CPP_MODEL?.trim() || '(auto)'
  }
  return null
}

function formatProviderFailure(stage: string, error: string, details: AnalysisProviderErrorDetails | undefined): string {
  if (error.includes('timed out after')) {
    return `Chapter generation timed out during ${stage}: ${error}`
  }
  if (isLengthExhaustionError(error, details)) {
    return `Chapter generation failed during ${stage}: output budget exhausted before valid chapter JSON was produced. ${error}`
  }
  if (details?.emptyContent) {
    if (details.hasReasoningContent) {
      return `Chapter generation failed during ${stage}: provider returned reasoning but no final content. ${error}`
    }
    return `Chapter generation failed during ${stage}: provider returned empty content. ${error}`
  }
  return `Chapter generation failed during ${stage}: ${error}`
}

function logChapterDiagnostics(
  stage: string,
  details: Record<string, string | number | boolean | null | undefined>,
  level: 'log' | 'error' = 'log',
): void {
  const body = Object.entries(details)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(' ')

  if (level === 'error') {
    console.error(`[generateChapters] stage=${stage} ${body}`)
    return
  }
  console.log(`[generateChapters] stage=${stage} ${body}`)
}

function parseChaptersModelOutput(text: string, transcript: TranscriptSeg[]): ParsedOutput {
  const baseDiagnostics = {
    rawParsedCount: 0,
    validChapterCount: 0,
    finalChapterCount: 0,
    rejectionReasons: [] as string[],
  }

  const jsonStr = extractJsonStr(text)
  if (!jsonStr) {
    return {
      chapters: [],
      error: `Model output does not contain valid JSON. Output starts with: ${text.substring(0, 200)}`,
      retryReason: 'unknown_format',
      diagnostics: baseDiagnostics,
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return {
      chapters: [],
      error: `JSON parse error: ${msg}. Output starts with: ${jsonStr.substring(0, 200)}`,
      retryReason: 'malformed_json',
      diagnostics: baseDiagnostics,
    }
  }

  let rawChapters: unknown[]

  if (typeof parsed === 'object' && parsed !== null && 'chapters' in parsed && Array.isArray((parsed as Record<string, unknown>).chapters)) {
    rawChapters = (parsed as Record<string, unknown>).chapters as unknown[]
  } else if (Array.isArray(parsed)) {
    rawChapters = parsed
  } else if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && !('chapters' in parsed)) {
    return {
      chapters: [],
      error: 'Model returned a single chapter object instead of {"chapters": [...]}. Must return a chapters array.',
      retryReason: 'single_object',
      diagnostics: baseDiagnostics,
    }
  } else {
    return {
      chapters: [],
      error: 'Model output is not a recognized JSON format (expected {"chapters": [...]}).',
      retryReason: 'unknown_format',
      diagnostics: baseDiagnostics,
    }
  }

  const diagnostics = {
    rawParsedCount: rawChapters.length,
    validChapterCount: 0,
    finalChapterCount: 0,
    rejectionReasons: [] as string[],
  }

  if (rawChapters.length === 0) {
    return {
      chapters: [],
      error: 'Model returned an empty chapters array.',
      retryReason: 'wrong_count',
      diagnostics,
    }
  }

  const range = acceptableChapterRange(transcript)
  const firstStartMs = transcript.length > 0 ? transcript[0].startMs : 0
  const lastEndMs = transcript.length > 0 ? transcript[transcript.length - 1].endMs : 0

  let chapters: ReplaceChapterInput[] = []
  const skippedReasons: string[] = diagnostics.rejectionReasons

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

  diagnostics.validChapterCount = chapters.length

  if (chapters.length === 0) {
    const reasonStr = skippedReasons.length > 0 ? ` Reasons: ${skippedReasons.join('; ')}` : ''
    return {
      chapters: [],
      error: `All model chapters were invalid.${reasonStr}`,
      retryReason: 'wrong_count',
      diagnostics,
    }
  }

  chapters.sort((a, b) => a.startMs - b.startMs)

  if (chapters.length > range.max) {
    skippedReasons.push(`dropped ${chapters.length - range.max} chapter(s) to satisfy max=${range.max}`)
    chapters = chapters.slice(0, range.max)
  }

  if (chapters.length < range.min) {
    const parts: string[] = []
    parts.push(`expected ${range.min}-${range.max} chapters for this transcript duration, got ${chapters.length}`)
    if (skippedReasons.length > 0) parts.push(`skipped: ${skippedReasons.join('; ')}`)
    diagnostics.finalChapterCount = chapters.length
    return {
      chapters,
      error: parts.join('. ') + '.',
      retryReason: 'wrong_count',
      diagnostics,
    }
  }

  for (let i = 1; i < chapters.length; i++) {
    if (chapters[i].startMs < chapters[i - 1].startMs) {
      diagnostics.finalChapterCount = chapters.length
      return {
        chapters,
        error: 'Chapters are not ordered by startMs after sort.',
        retryReason: 'ordering',
        diagnostics,
      }
    }
  }

  if (transcript.length > 0) {
    const gapThreshold = Math.max(5000, lastEndMs * 0.05)
    const firstChapterStart = chapters[0].startMs
    const lastChapterEnd = chapters[chapters.length - 1].endMs

    if (firstChapterStart > firstStartMs + gapThreshold && chapters.length < range.max) {
      chapters.unshift({ title: 'Opening', summary: 'The conversation begins.', startMs: firstStartMs, endMs: firstChapterStart })
    }

    if (lastChapterEnd < lastEndMs - gapThreshold && chapters.length < range.max) {
      chapters.push({ title: 'Closing', summary: 'Final remarks and wrap-up.', startMs: lastChapterEnd, endMs: lastEndMs })
    }
  }

  diagnostics.finalChapterCount = chapters.length

  return { chapters, diagnostics }
}

function normalizeFinalChapters(chapters: ReplaceChapterInput[], transcript: TranscriptSeg[]): ReplaceChapterInput[] {
  if (chapters.length === 0 || transcript.length === 0) return chapters

  const firstStart = transcript[0].startMs
  const lastEnd = transcript[transcript.length - 1].endMs
  const normalized = [...chapters]
    .map((ch) => ({
      ...ch,
      startMs: Math.max(firstStart, Math.round(ch.startMs)),
      endMs: Math.min(lastEnd, Math.round(ch.endMs)),
    }))
    .filter((ch) => ch.endMs > ch.startMs)
    .sort((a, b) => a.startMs - b.startMs)

  for (let i = 1; i < normalized.length; i++) {
    if (normalized[i].startMs < normalized[i - 1].endMs) {
      normalized[i].startMs = normalized[i - 1].endMs
    }
    if (normalized[i].endMs <= normalized[i].startMs) {
      normalized[i].endMs = Math.min(lastEnd, normalized[i].startMs + 1000)
    }
  }

  if (normalized.length > 0 && normalized[0].startMs > firstStart) {
    normalized[0].startMs = firstStart
  }
  if (normalized.length > 0 && normalized[normalized.length - 1].endMs < lastEnd) {
    normalized[normalized.length - 1].endMs = lastEnd
  }

  return normalized
}

function buildMockChapters(transcript: TranscriptSeg[]): ReplaceChapterInput[] {
  if (transcript.length === 0) return []
  const range = acceptableChapterRange(transcript)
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

export async function generateChapters(projectId: string): Promise<GenerateResult> {
  console.log(`[generateChapters] started projectId=${projectId}`)
  const project = await getMediaProjectById(projectId)
  if (!project) {
    return { success: false, error: `Project not found: ${projectId}` }
  }
  if (project.transcript.length === 0) {
    return { success: false, error: 'Cannot generate chapters: project has no transcript segments' }
  }

  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'
  const modelName = getAnalysisModelName(providerName)
  const range = acceptableChapterRange(project.transcript)
  const requestedCount = Math.max(range.min, Math.min(range.max, Math.round((range.min + range.max) / 2)))

  if (providerName === 'mock') {
    const chapters = buildMockChapters(project.transcript)
    const replaceResult = await replaceProjectChapters(projectId, chapters)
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

  logChapterDiagnostics('context', {
    provider: providerName,
    model: modelName ?? 'n/a',
    mode: useRepresentative ? 'representative' : 'full',
    transcriptSegments: contextResult.diagnostics.totalSegments,
    selectedSegments: contextResult.diagnostics.selectedSegments,
    estChars: contextResult.diagnostics.approxChars,
    estTokens: contextResult.diagnostics.approxTokens,
    requestedRange: `${range.min}-${range.max}`,
    requestedCount,
    outputBudget: getCappedMaxTokens(chaptersProfile),
  })

  const firstResult = await generateWithTimeout(
    buildAnalysisInput(chaptersProfile, {
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: buildChaptersPrompt(contextResult.segments, range),
    }),
    'chapters:first-pass',
  )

  let finalResult = firstResult
  let finalStage = 'chapters:first-pass'

  if (!firstResult.success && (isRetryableEmptyContent(firstResult.details) || isLengthExhaustionError(firstResult.error, firstResult.details))) {
    const retryPrompt = isLengthExhaustionError(firstResult.error, firstResult.details)
      ? buildRepairPrompt(contextResult.segments, range)
      : buildReasoningRetryPrompt(contextResult.segments, range)

    logChapterDiagnostics('retry-requested', {
      provider: providerName,
      model: modelName ?? 'n/a',
      reason: isLengthExhaustionError(firstResult.error, firstResult.details) ? 'length' : 'reasoning-empty',
      firstPassError: firstResult.error,
    })

    const retryResult = await generateWithTimeout(
      buildRetryAnalysisInput(chaptersProfile, {
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: retryPrompt,
      }),
      'chapters:retry',
    )

    if (retryResult.success) {
      finalResult = retryResult
      finalStage = 'chapters:retry'
    } else {
      const failure = formatProviderFailure('retry', retryResult.error, retryResult.details)
      logChapterDiagnostics('provider-failure', {
        provider: providerName,
        model: modelName ?? 'n/a',
        stage: 'retry',
        finishReason: retryResult.details?.finishReason,
        emptyContent: retryResult.details?.emptyContent,
        hasReasoningContent: retryResult.details?.hasReasoningContent,
        error: retryResult.error,
      }, 'error')
      return { success: false, error: failure }
    }
  }

  if (!finalResult.success) {
    const failure = formatProviderFailure('first pass', finalResult.error, finalResult.details)
    logChapterDiagnostics('provider-failure', {
      provider: providerName,
      model: modelName ?? 'n/a',
      stage: 'first-pass',
      finishReason: finalResult.details?.finishReason,
      emptyContent: finalResult.details?.emptyContent,
      hasReasoningContent: finalResult.details?.hasReasoningContent,
      error: finalResult.error,
    }, 'error')
    return { success: false, error: failure }
  }

  let parsed = parseChaptersModelOutput(finalResult.text, project.transcript)
  logChapterDiagnostics('parse', {
    provider: providerName,
    model: modelName ?? 'n/a',
    sourceStage: finalStage,
    rawParsedCount: parsed.diagnostics.rawParsedCount,
    validChapterCount: parsed.diagnostics.validChapterCount,
    postParseCount: parsed.diagnostics.finalChapterCount,
    retryReason: parsed.retryReason ?? 'none',
    rejectionReasons: parsed.diagnostics.rejectionReasons.length > 0 ? parsed.diagnostics.rejectionReasons.join(' | ') : 'none',
    parseError: parsed.error ?? 'none',
  })

  if (parsed.error) {
    logChapterDiagnostics('repair-requested', {
      provider: providerName,
      model: modelName ?? 'n/a',
      retryReason: parsed.retryReason ?? 'unknown',
      parseError: parsed.error,
    })

    const repairResult = await generateWithTimeout(
      buildRetryAnalysisInput(chaptersProfile, {
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildRepairPrompt(contextResult.segments, range),
      }),
      'chapters:repair',
    )

    if (!repairResult.success) {
      const failure = formatProviderFailure('repair', repairResult.error, repairResult.details)
      logChapterDiagnostics('provider-failure', {
        provider: providerName,
        model: modelName ?? 'n/a',
        stage: 'repair',
        finishReason: repairResult.details?.finishReason,
        emptyContent: repairResult.details?.emptyContent,
        hasReasoningContent: repairResult.details?.hasReasoningContent,
        error: repairResult.error,
      }, 'error')
      return { success: false, error: failure }
    }

    parsed = parseChaptersModelOutput(repairResult.text, project.transcript)
    logChapterDiagnostics('parse-repair', {
      provider: providerName,
      model: modelName ?? 'n/a',
      rawParsedCount: parsed.diagnostics.rawParsedCount,
      validChapterCount: parsed.diagnostics.validChapterCount,
      postParseCount: parsed.diagnostics.finalChapterCount,
      retryReason: parsed.retryReason ?? 'none',
      rejectionReasons: parsed.diagnostics.rejectionReasons.length > 0 ? parsed.diagnostics.rejectionReasons.join(' | ') : 'none',
      parseError: parsed.error ?? 'none',
    })

    if (parsed.error) {
      return {
        success: false,
        error: `Chapter generation failed: could not parse valid chapters after repair. ${parsed.error}`,
      }
    }
  }

  const normalized = normalizeFinalChapters(parsed.chapters, project.transcript)
  if (normalized.length === 0) {
    logChapterDiagnostics('normalization-empty', {
      provider: providerName,
      model: modelName ?? 'n/a',
      rawParsedCount: parsed.diagnostics.rawParsedCount,
      validChapterCount: parsed.diagnostics.validChapterCount,
      postParseCount: parsed.diagnostics.finalChapterCount,
      normalizedCount: 0,
      rejectionReasons: parsed.diagnostics.rejectionReasons.length > 0 ? parsed.diagnostics.rejectionReasons.join(' | ') : 'none',
    }, 'error')
    return {
      success: false,
      error: 'Chapter generation failed: final chapter list is empty after validation and normalization.',
    }
  }

  const replaceResult = await replaceProjectChapters(projectId, normalized)

  logChapterDiagnostics('saved', {
    provider: providerName,
    model: modelName ?? 'n/a',
    finalSavedCount: replaceResult.insertedCount,
    requestedRange: `${range.min}-${range.max}`,
    requestedCount,
    rawParsedCount: parsed.diagnostics.rawParsedCount,
    validChapterCount: parsed.diagnostics.validChapterCount,
    postParseCount: parsed.diagnostics.finalChapterCount,
    normalizedCount: normalized.length,
    rejectionReasons: parsed.diagnostics.rejectionReasons.length > 0 ? parsed.diagnostics.rejectionReasons.join(' | ') : 'none',
  })

  if (replaceResult.insertedCount === 0) {
    return {
      success: false,
      error: 'Chapter generation failed: final saved chapter count is 0.',
    }
  }

  return { success: true, count: replaceResult.insertedCount }
}

export {
  parseChaptersModelOutput,
  acceptableChapterRange,
  shouldUseRepresentativeContext,
}
