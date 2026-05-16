import { getMediaProjectById } from '@/db/queries/get-media-project'
import { replaceProjectChapters } from '@/db/queries/update-chapters'
import type { ReplaceChapterInput } from '@/db/queries/update-chapters'
import { getAnalysisProvider } from '@/lib/server/analysis/get-analysis-provider'
import type { AnalysisInput, AnalysisProviderErrorDetails } from '@/lib/server/analysis/types'
import { buildAnalysisInput, buildRetryAnalysisInput, getCappedMaxTokens, getTaskProfile } from '@/lib/server/analysis/task-profiles'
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
const COVERAGE_WINDOW_CONTEXT_MAX_SEGMENTS = 9
const COVERAGE_VALIDATION_MIN_RATIO = 0.85
const COVERAGE_VALIDATION_MIN_END_RATIO = 0.85
const ANALYSIS_STAGE_TIMEOUT_MS = parseInt(process.env.ANALYSIS_STAGE_TIMEOUT_MS ?? '120000', 10)

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

interface ChapterWindow {
  windowIndex: number
  startMs: number
  endMs: number
}

interface WindowContext {
  window: ChapterWindow
  segments: TranscriptSeg[]
}

interface CoverageValidationResult {
  ok: boolean
  coverageRatio: number
  lastEndRatio: number
  firstStartGapMs: number
  error?: string
}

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

function pickEvenlySpacedIndices(total: number, desired: number): number[] {
  if (total <= 0 || desired <= 0) return []
  if (total <= desired) return Array.from({ length: total }, (_, i) => i)

  const indices = new Set<number>([0, total - 1])
  for (let i = 0; i < desired; i++) {
    const ratio = desired <= 1 ? 0 : i / (desired - 1)
    indices.add(Math.round(ratio * (total - 1)))
    if (indices.size >= desired) break
  }

  return [...indices]
    .sort((a, b) => a - b)
    .slice(0, desired)
}

function getCoverageChapterCount(durationMs: number): number {
  const durationMinutes = durationMs / (60 * 1000)

  if (durationMinutes >= 120) return 10
  if (durationMinutes >= 90) return 9
  if (durationMinutes >= 60) return 8
  if (durationMinutes >= 45) return 7
  if (durationMinutes >= 30) return 6
  if (durationMinutes >= 20) return 5
  return 4
}

function planCoverageChapterWindows(transcript: TranscriptSeg[]): ChapterWindow[] {
  if (transcript.length === 0) return []

  const ordered = [...transcript].sort((a, b) => a.startMs - b.startMs)
  const transcriptStartMs = ordered[0].startMs
  const transcriptEndMs = ordered[ordered.length - 1].endMs
  const totalDurationMs = Math.max(1, transcriptEndMs - transcriptStartMs)
  const chapterCount = getCoverageChapterCount(totalDurationMs)

  const windows: ChapterWindow[] = []
  for (let i = 0; i < chapterCount; i++) {
    const rawStart = transcriptStartMs + Math.floor((totalDurationMs * i) / chapterCount)
    const rawEnd = i === chapterCount - 1
      ? transcriptEndMs
      : transcriptStartMs + Math.floor((totalDurationMs * (i + 1)) / chapterCount)

    const startMs = i === 0 ? transcriptStartMs : Math.max(rawStart, windows[i - 1].endMs)
    const endMs = i === chapterCount - 1 ? transcriptEndMs : Math.max(startMs + 1, rawEnd)
    windows.push({ windowIndex: i, startMs, endMs })
  }

  if (windows.length > 0) {
    windows[0].startMs = transcriptStartMs
    windows[windows.length - 1].endMs = transcriptEndMs
  }

  return windows
}

function pickWindowRepresentativeSegments(windowSegments: TranscriptSeg[], maxSegments: number): TranscriptSeg[] {
  if (windowSegments.length <= maxSegments) return windowSegments

  const selectedIndices = pickEvenlySpacedIndices(windowSegments.length, maxSegments)
  return selectedIndices.map((idx) => windowSegments[idx])
}

function buildCoverageWindowContexts(transcript: TranscriptSeg[], windows: ChapterWindow[]): WindowContext[] {
  const ordered = [...transcript].sort((a, b) => a.startMs - b.startMs)

  return windows.map((window) => {
    const windowSegments = ordered.filter((seg) => seg.endMs > window.startMs && seg.startMs < window.endMs)
    const selected = pickWindowRepresentativeSegments(windowSegments, COVERAGE_WINDOW_CONTEXT_MAX_SEGMENTS)
    return {
      window,
      segments: selected,
    }
  })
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

const COVERAGE_JSON_EXAMPLE = `{"chapters":[{"windowIndex":0,"title":"Opening context","summary":"Sets up the topic and initial framing."},{"windowIndex":1,"title":"Core discussion","summary":"Develops the main ideas and evidence."},{"windowIndex":2,"title":"Wrap-up","summary":"Summarizes conclusions and final remarks."}]}`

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

function formatWindowContext(segments: TranscriptSeg[]): string {
  if (segments.length === 0) {
    return '(no segments available in this window)'
  }

  return segments
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')
}

function buildCoverageChaptersPrompt(contexts: WindowContext[], totalDurationMs: number): string {
  const windowsText = contexts
    .map(({ window, segments }) => `Window ${window.windowIndex}: ${window.startMs}-${window.endMs}ms\nContext:\n${formatWindowContext(segments)}`)
    .join('\n\n')

  return `Create chapter titles and summaries for every provided timeline window. The windows already define full media coverage and must not be skipped.

Return ONLY a valid JSON object with a "chapters" array.

Required shape:
${COVERAGE_JSON_EXAMPLE}

Rules:
- Return exactly ${contexts.length} chapter objects.
- Include each windowIndex from 0 to ${Math.max(0, contexts.length - 1)} exactly once.
- Each chapter object must include: windowIndex, title, summary.
- title: short and specific.
- summary: exactly 1 sentence.
- Do NOT return startMs/endMs for this long-transcript mode.
- Do NOT invent windows. Do NOT skip windows.
- Do NOT output highlights, insights, quotes, or key moments. Only chapter metadata.
- Timeline coverage is fixed by the provided windows (${totalDurationMs}ms total).

Do NOT return a single chapter object. Do NOT return a bare array. Return ONLY the JSON object. No thinking. /no_think

Window plan and representative context:
${windowsText}`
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

function buildCoverageRepairPrompt(contexts: WindowContext[]): string {
  return `[ERROR: Your previous response did not match the required format. You must return ONLY a valid JSON object with a "chapters" array.]

Return ONLY this shape:
${COVERAGE_JSON_EXAMPLE}

Rules:
- Return exactly ${contexts.length} chapters.
- Include each windowIndex exactly once from 0 to ${Math.max(0, contexts.length - 1)}.
- Each chapter must include windowIndex, title, summary.
- Do NOT include startMs or endMs.
- No markdown. No explanations. /no_think

${contexts
  .map(({ window, segments }) => `Window ${window.windowIndex}: ${window.startMs}-${window.endMs}ms\n${formatWindowContext(segments)}`)
  .join('\n\n')}`
}

interface ParsedOutput {
  chapters: ReplaceChapterInput[]
  error?: string
  retryReason?: ParseRetryReason
  diagnostics: ParseDiagnostics
}

interface CoverageChapterOutput {
  windowIndex: number
  title: string
  summary: string
}

interface ParsedCoverageOutput {
  chapters: CoverageChapterOutput[]
  error?: string
  retryReason?: ParseRetryReason
  diagnostics: ParseDiagnostics
}

type ParseRetryReason = 'single_object' | 'wrong_count' | 'malformed_json' | 'unknown_format' | 'ordering'

interface ParseDiagnostics {
  rawParsedCount: number
  validChapterCount: number
  finalChapterCount: number
  rejectionReasons: string[]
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

function parseCoverageModelOutput(text: string, windows: ChapterWindow[]): ParsedCoverageOutput {
  const expectedWindowIndices = new Set<number>(windows.map((w) => w.windowIndex))
  const baseDiagnostics: ParseDiagnostics = {
    rawParsedCount: 0,
    validChapterCount: 0,
    finalChapterCount: 0,
    rejectionReasons: [],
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

  const diagnostics: ParseDiagnostics = {
    rawParsedCount: rawChapters.length,
    validChapterCount: 0,
    finalChapterCount: 0,
    rejectionReasons: [],
  }

  if (rawChapters.length === 0) {
    return {
      chapters: [],
      error: 'Model returned an empty chapters array.',
      retryReason: 'wrong_count',
      diagnostics,
    }
  }

  const byWindowIndex = new Map<number, CoverageChapterOutput>()
  for (const ch of rawChapters) {
    if (typeof ch !== 'object' || ch === null) {
      diagnostics.rejectionReasons.push('non-object entry')
      continue
    }

    const obj = ch as Record<string, unknown>
    const windowIndex = typeof obj.windowIndex === 'number' ? Math.trunc(obj.windowIndex) : NaN
    const title = String(obj.title ?? '').trim()
    const summary = String(obj.summary ?? '').trim()

    if (Number.isNaN(windowIndex)) {
      diagnostics.rejectionReasons.push('chapter missing windowIndex')
      continue
    }
    if (!expectedWindowIndices.has(windowIndex)) {
      diagnostics.rejectionReasons.push(`unknown windowIndex ${windowIndex}`)
      continue
    }
    if (!title) {
      diagnostics.rejectionReasons.push(`window ${windowIndex} missing title`)
      continue
    }
    if (!summary) {
      diagnostics.rejectionReasons.push(`window ${windowIndex} missing summary`)
      continue
    }
    if (byWindowIndex.has(windowIndex)) {
      diagnostics.rejectionReasons.push(`duplicate windowIndex ${windowIndex}`)
      continue
    }

    byWindowIndex.set(windowIndex, { windowIndex, title, summary })
  }

  diagnostics.validChapterCount = byWindowIndex.size

  if (byWindowIndex.size !== windows.length) {
    const missing = windows
      .map((w) => w.windowIndex)
      .filter((idx) => !byWindowIndex.has(idx))
    diagnostics.finalChapterCount = byWindowIndex.size
    return {
      chapters: [...byWindowIndex.values()].sort((a, b) => a.windowIndex - b.windowIndex),
      error: `Expected ${windows.length} chapters for coverage windows, got ${byWindowIndex.size}. Missing windowIndex values: ${missing.join(', ') || 'none'}.`,
      retryReason: 'wrong_count',
      diagnostics,
    }
  }

  const chapters = windows.map((window) => byWindowIndex.get(window.windowIndex)!)
  diagnostics.finalChapterCount = chapters.length
  return { chapters, diagnostics }
}

function applyCoverageWindowChapters(
  windows: ChapterWindow[],
  modelChapters: CoverageChapterOutput[],
): ReplaceChapterInput[] {
  const byWindowIndex = new Map<number, CoverageChapterOutput>(
    modelChapters.map((chapter) => [chapter.windowIndex, chapter]),
  )

  return windows.map((window) => {
    const modelChapter = byWindowIndex.get(window.windowIndex)
    if (!modelChapter) {
      return {
        title: `Chapter ${window.windowIndex + 1}`,
        summary: 'Timeline coverage chapter.',
        startMs: window.startMs,
        endMs: window.endMs,
      }
    }

    return {
      title: modelChapter.title,
      summary: modelChapter.summary,
      startMs: window.startMs,
      endMs: window.endMs,
    }
  })
}

function getCoverageWindowRanges(windows: ChapterWindow[]): string {
  return windows.map((window) => `${window.windowIndex}:${window.startMs}-${window.endMs}`).join('|')
}

function getFinalChapterRanges(chapters: ReplaceChapterInput[]): string {
  return chapters.map((chapter, index) => `${index}:${chapter.startMs}-${chapter.endMs}`).join('|')
}

function validateLongTranscriptCoverage(
  chapters: ReplaceChapterInput[],
  transcript: TranscriptSeg[],
): CoverageValidationResult {
  if (chapters.length === 0 || transcript.length === 0) {
    return {
      ok: false,
      coverageRatio: 0,
      lastEndRatio: 0,
      firstStartGapMs: 0,
      error: 'No chapters or transcript available for coverage validation.',
    }
  }

  const ordered = [...chapters].sort((a, b) => a.startMs - b.startMs)
  const transcriptStart = transcript[0].startMs
  const transcriptEnd = transcript[transcript.length - 1].endMs
  const totalDuration = Math.max(1, transcriptEnd - transcriptStart)
  const allowedStartGapMs = Math.max(5_000, Math.round(totalDuration * 0.03))

  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i].startMs < ordered[i - 1].startMs) {
      return {
        ok: false,
        coverageRatio: 0,
        lastEndRatio: 0,
        firstStartGapMs: ordered[0].startMs - transcriptStart,
        error: 'Coverage validation failed: chapters are not ordered by startMs.',
      }
    }
  }

  const firstStartGapMs = Math.max(0, ordered[0].startMs - transcriptStart)
  const clipped = ordered
    .map((chapter) => ({
      startMs: Math.max(transcriptStart, chapter.startMs),
      endMs: Math.min(transcriptEnd, chapter.endMs),
    }))
    .filter((chapter) => chapter.endMs > chapter.startMs)

  let coveredMs = 0
  let currentStart = clipped[0]?.startMs ?? transcriptStart
  let currentEnd = clipped[0]?.endMs ?? transcriptStart

  for (let i = 1; i < clipped.length; i++) {
    const chapter = clipped[i]
    if (chapter.startMs > currentEnd) {
      coveredMs += currentEnd - currentStart
      currentStart = chapter.startMs
      currentEnd = chapter.endMs
      continue
    }
    currentEnd = Math.max(currentEnd, chapter.endMs)
  }
  coveredMs += Math.max(0, currentEnd - currentStart)

  const coverageRatio = coveredMs / totalDuration
  const lastEndRatio = (ordered[ordered.length - 1].endMs - transcriptStart) / totalDuration
  const hasLateChapter = ordered.some((chapter) => chapter.startMs >= transcriptStart + totalDuration * 0.6)

  if (firstStartGapMs > allowedStartGapMs) {
    return {
      ok: false,
      coverageRatio,
      lastEndRatio,
      firstStartGapMs,
      error: `Coverage validation failed: first chapter starts too late (${firstStartGapMs}ms gap).`,
    }
  }
  if (lastEndRatio < COVERAGE_VALIDATION_MIN_END_RATIO) {
    return {
      ok: false,
      coverageRatio,
      lastEndRatio,
      firstStartGapMs,
      error: `Coverage validation failed: last chapter ends too early (${Math.round(lastEndRatio * 100)}% of duration).`,
    }
  }
  if (coverageRatio < COVERAGE_VALIDATION_MIN_RATIO) {
    return {
      ok: false,
      coverageRatio,
      lastEndRatio,
      firstStartGapMs,
      error: `Coverage validation failed: chapters cover only ${Math.round(coverageRatio * 100)}% of duration.`,
    }
  }
  if (!hasLateChapter) {
    return {
      ok: false,
      coverageRatio,
      lastEndRatio,
      firstStartGapMs,
      error: 'Coverage validation failed: chapters cluster too early with no late timeline chapter.',
    }
  }

  return {
    ok: true,
    coverageRatio,
    lastEndRatio,
    firstStartGapMs,
  }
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

  const transcriptDurationMs = getTranscriptDurationMs(project.transcript)
  const useCoverageWindows = shouldUseRepresentativeContext(project.transcript)

  if (useCoverageWindows) {
    const windows = planCoverageChapterWindows(project.transcript)
    const windowContexts = buildCoverageWindowContexts(project.transcript, windows)
    const totalSelectedSegments = windowContexts.reduce((sum, context) => sum + context.segments.length, 0)

    logChapterDiagnostics('coverage-plan', {
      provider: providerName,
      model: modelName ?? 'n/a',
      transcriptDurationMs,
      transcriptSegments: project.transcript.length,
      plannedChapterCount: windows.length,
      selectedWindowContextSegments: totalSelectedSegments,
      chapterWindowRanges: getCoverageWindowRanges(windows),
      outputBudget: getCappedMaxTokens(chaptersProfile),
    })

    const firstResult = await generateWithTimeout(
      buildAnalysisInput(chaptersProfile, {
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildCoverageChaptersPrompt(windowContexts, transcriptDurationMs),
      }),
      'chapters:coverage:first-pass',
    )

    let finalResult = firstResult
    let finalStage = 'chapters:coverage:first-pass'

    if (!firstResult.success && (isRetryableEmptyContent(firstResult.details) || isLengthExhaustionError(firstResult.error, firstResult.details))) {
      logChapterDiagnostics('retry-requested', {
        provider: providerName,
        model: modelName ?? 'n/a',
        mode: 'coverage-windows',
        reason: isLengthExhaustionError(firstResult.error, firstResult.details) ? 'length' : 'reasoning-empty',
        firstPassError: firstResult.error,
      })

      const retryResult = await generateWithTimeout(
        buildRetryAnalysisInput(chaptersProfile, {
          systemPrompt: SYSTEM_PROMPT,
          userPrompt: buildCoverageRepairPrompt(windowContexts),
        }),
        'chapters:coverage:retry',
      )

      if (retryResult.success) {
        finalResult = retryResult
        finalStage = 'chapters:coverage:retry'
      } else {
        const failure = formatProviderFailure('coverage retry', retryResult.error, retryResult.details)
        logChapterDiagnostics('provider-failure', {
          provider: providerName,
          model: modelName ?? 'n/a',
          stage: 'coverage-retry',
          finishReason: retryResult.details?.finishReason,
          emptyContent: retryResult.details?.emptyContent,
          hasReasoningContent: retryResult.details?.hasReasoningContent,
          error: retryResult.error,
        }, 'error')
        return { success: false, error: failure }
      }
    }

    if (!finalResult.success) {
      const failure = formatProviderFailure('coverage first pass', finalResult.error, finalResult.details)
      logChapterDiagnostics('provider-failure', {
        provider: providerName,
        model: modelName ?? 'n/a',
        stage: 'coverage-first-pass',
        finishReason: finalResult.details?.finishReason,
        emptyContent: finalResult.details?.emptyContent,
        hasReasoningContent: finalResult.details?.hasReasoningContent,
        error: finalResult.error,
      }, 'error')
      return { success: false, error: failure }
    }

    let parsedCoverage = parseCoverageModelOutput(finalResult.text, windows)
    logChapterDiagnostics('coverage-parse', {
      provider: providerName,
      model: modelName ?? 'n/a',
      sourceStage: finalStage,
      rawParsedCount: parsedCoverage.diagnostics.rawParsedCount,
      validChapterCount: parsedCoverage.diagnostics.validChapterCount,
      postParseCount: parsedCoverage.diagnostics.finalChapterCount,
      retryReason: parsedCoverage.retryReason ?? 'none',
      rejectionReasons: parsedCoverage.diagnostics.rejectionReasons.length > 0 ? parsedCoverage.diagnostics.rejectionReasons.join(' | ') : 'none',
      parseError: parsedCoverage.error ?? 'none',
    })

    if (parsedCoverage.error) {
      const repairResult = await generateWithTimeout(
        buildRetryAnalysisInput(chaptersProfile, {
          systemPrompt: SYSTEM_PROMPT,
          userPrompt: buildCoverageRepairPrompt(windowContexts),
        }),
        'chapters:coverage:repair',
      )

      if (!repairResult.success) {
        const failure = formatProviderFailure('coverage repair', repairResult.error, repairResult.details)
        logChapterDiagnostics('provider-failure', {
          provider: providerName,
          model: modelName ?? 'n/a',
          stage: 'coverage-repair',
          finishReason: repairResult.details?.finishReason,
          emptyContent: repairResult.details?.emptyContent,
          hasReasoningContent: repairResult.details?.hasReasoningContent,
          error: repairResult.error,
        }, 'error')
        return { success: false, error: failure }
      }

      parsedCoverage = parseCoverageModelOutput(repairResult.text, windows)
      logChapterDiagnostics('coverage-parse-repair', {
        provider: providerName,
        model: modelName ?? 'n/a',
        rawParsedCount: parsedCoverage.diagnostics.rawParsedCount,
        validChapterCount: parsedCoverage.diagnostics.validChapterCount,
        postParseCount: parsedCoverage.diagnostics.finalChapterCount,
        retryReason: parsedCoverage.retryReason ?? 'none',
        rejectionReasons: parsedCoverage.diagnostics.rejectionReasons.length > 0 ? parsedCoverage.diagnostics.rejectionReasons.join(' | ') : 'none',
        parseError: parsedCoverage.error ?? 'none',
      })

      if (parsedCoverage.error) {
        return {
          success: false,
          error: `Chapter generation failed: could not parse valid coverage chapters after repair. ${parsedCoverage.error}`,
        }
      }
    }

    const coverageMapped = applyCoverageWindowChapters(windows, parsedCoverage.chapters)
    const normalizedCoverage = normalizeFinalChapters(coverageMapped, project.transcript)

    if (normalizedCoverage.length === 0) {
      return {
        success: false,
        error: 'Chapter generation failed: final chapter list is empty after coverage planning.',
      }
    }

    const coverageValidation = validateLongTranscriptCoverage(normalizedCoverage, project.transcript)
    logChapterDiagnostics('coverage-validation', {
      provider: providerName,
      model: modelName ?? 'n/a',
      coveragePct: Math.round(coverageValidation.coverageRatio * 100),
      lastEndPct: Math.round(coverageValidation.lastEndRatio * 100),
      firstStartGapMs: coverageValidation.firstStartGapMs,
      finalSavedChapterRanges: getFinalChapterRanges(normalizedCoverage),
      validationError: coverageValidation.error ?? 'none',
    }, coverageValidation.ok ? 'log' : 'error')

    if (!coverageValidation.ok) {
      return {
        success: false,
        error: coverageValidation.error ?? 'Chapter generation failed: long-transcript coverage validation failed.',
      }
    }

    const replaceResult = await replaceProjectChapters(projectId, normalizedCoverage)
    if (replaceResult.insertedCount === 0) {
      return {
        success: false,
        error: 'Chapter generation failed: final saved chapter count is 0.',
      }
    }

    logChapterDiagnostics('saved', {
      provider: providerName,
      model: modelName ?? 'n/a',
      mode: 'coverage-windows',
      transcriptDurationMs,
      plannedChapterCount: windows.length,
      finalSavedCount: replaceResult.insertedCount,
      chapterWindowRanges: getCoverageWindowRanges(windows),
      finalSavedChapterRanges: getFinalChapterRanges(normalizedCoverage),
      coveragePct: Math.round(coverageValidation.coverageRatio * 100),
    })

    return { success: true, count: replaceResult.insertedCount }
  }

  logChapterDiagnostics('context', {
    provider: providerName,
    model: modelName ?? 'n/a',
    mode: 'full',
    transcriptSegments: project.transcript.length,
    transcriptDurationMs,
    requestedRange: `${range.min}-${range.max}`,
    requestedCount,
    outputBudget: getCappedMaxTokens(chaptersProfile),
  })

  const firstResult = await generateWithTimeout(
    buildAnalysisInput(chaptersProfile, {
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: buildChaptersPrompt(project.transcript, range),
    }),
    'chapters:first-pass',
  )

  let finalResult = firstResult
  let finalStage = 'chapters:first-pass'

  if (!firstResult.success && (isRetryableEmptyContent(firstResult.details) || isLengthExhaustionError(firstResult.error, firstResult.details))) {
    const retryPrompt = isLengthExhaustionError(firstResult.error, firstResult.details)
      ? buildRepairPrompt(project.transcript, range)
      : buildReasoningRetryPrompt(project.transcript, range)

    logChapterDiagnostics('retry-requested', {
      provider: providerName,
      model: modelName ?? 'n/a',
      mode: 'full',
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
        userPrompt: buildRepairPrompt(project.transcript, range),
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
    mode: 'full',
    finalSavedCount: replaceResult.insertedCount,
    requestedRange: `${range.min}-${range.max}`,
    requestedCount,
    rawParsedCount: parsed.diagnostics.rawParsedCount,
    validChapterCount: parsed.diagnostics.validChapterCount,
    postParseCount: parsed.diagnostics.finalChapterCount,
    normalizedCount: normalized.length,
    finalSavedChapterRanges: getFinalChapterRanges(normalized),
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
  planCoverageChapterWindows,
  buildCoverageWindowContexts,
  applyCoverageWindowChapters,
  validateLongTranscriptCoverage,
  parseCoverageModelOutput,
}
