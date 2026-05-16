import { getMediaProjectById } from '@/db/queries/get-media-project'
import { getAnalysisProvider } from '@/lib/server/analysis/get-analysis-provider'
import type { AnalysisProviderErrorDetails } from '@/lib/server/analysis/types'
import { getContextSelector } from '@/lib/server/context/get-context-selector'
import { extractJsonStr } from '@/lib/server/generate-extracted-items'
import type { SourceRange } from '@/lib/workbench/types'

interface ProjectAnswer {
  answer: string
  citations: SourceRange[]
}

interface AnswerProjectQuestionSuccess {
  success: true
  result: ProjectAnswer
}

interface AnswerProjectQuestionError {
  success: false
  error: string
}

type AnswerProjectQuestionOutcome = AnswerProjectQuestionSuccess | AnswerProjectQuestionError

const ANALYSIS_MAX_TOKENS = parseInt(process.env.ANALYSIS_MAX_TOKENS ?? '2048', 10)
const MAX_TOKENS_CAP = 6144

type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

const SYSTEM_PROMPT = `You are a precise Q&A assistant. You answer questions about transcripts by citing specific segments.

CRITICAL RULES:
- Do NOT think step by step.
- Do NOT include reasoning or explanations.
- Do NOT output any thinking, chain-of-thought, or internal monologue.
- Return ONLY a valid JSON object. No markdown, no code fences, no commentary.
- The JSON object must have "answer" (string) and "citations" (array).
- answer must be a non-empty string grounded in the transcript.
- citations must be an array of objects with "segment_id", "startMs", and "endMs".
- segment_id must be one of the ids from the transcript. Do NOT invent ids.
- startMs and endMs must be numbers from the cited segment.
/no_think`

const JSON_EXAMPLE = `{"answer":"The speaker discusses the importance of creativity in the first segment.","citations":[{"segment_id":"seg-01","startMs":0,"endMs":5000}]}`

function buildLlamaPrompt(question: string, transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 120)
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `Answer this question about the transcript. Return ONLY a valid JSON object with "answer" and "citations".

Required shape:
${JSON_EXAMPLE}

Rules:
- "answer" must be a non-empty string that directly answers the question using only information from the transcript.
- "citations" must be an array of objects, each with "segment_id" (must match a transcript segment id), "startMs" (number), and "endMs" (number).
- Cite at least one segment that supports your answer. Prefer the most relevant segments.
- If the transcript does not contain information to answer the question, say so in the answer and still cite the closest segment.

Do NOT return a bare string. Do NOT return a bare array. Return ONLY the JSON object. No thinking. /no_think

Question: ${question}

Transcript:
${transcriptText}`
}

function buildRepairPrompt(question: string, transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 120)
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `[ERROR: Your previous response did not match the required format. You must return ONLY a valid JSON object with "answer" (string) and "citations" (array of objects with "segment_id", "startMs", "endMs"). Do NOT return a bare string. Do NOT include markdown, prose, comments, or reasoning.]

Return ONLY this shape:
${JSON_EXAMPLE}

Now answer this question using the transcript. /no_think

Question: ${question}

Transcript:
${transcriptText}`
}

function buildReasoningRetryPrompt(question: string, transcript: TranscriptSeg[]): string {
  const transcriptText = transcript
    .slice(0, 120)
    .map((seg) => `[${seg.id}] ${seg.startMs}-${seg.endMs}ms${seg.speaker ? ` (${seg.speaker})` : ''}: ${seg.text}`)
    .join('\n')

  return `[IMPORTANT: Your previous response produced only reasoning/thinking content with no final answer. You MUST output ONLY the JSON object below. No reasoning. No thinking. No explanation. Return ONLY {"answer": "...", "citations": [...]} /no_think]

Return ONLY a JSON object with "answer" and "citations" answering this question. No thinking. No explanation. /no_think

Question: ${question}

Transcript:
${transcriptText}`
}

interface ParsedAnswer {
  answer: string
  citations: SourceRange[]
  error?: string
  retryReason?: 'empty_answer' | 'no_citations' | 'invalid_citations' | 'malformed_json' | 'unknown_format'
}

function parseAnswerModelOutput(
  text: string,
  transcript: TranscriptSeg[],
): ParsedAnswer {
  const jsonStr = extractJsonStr(text)

  if (!jsonStr) {
    return { answer: '', citations: [], error: `Model output does not contain valid JSON. Output starts with: ${text.substring(0, 200)}`, retryReason: 'unknown_format' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { answer: '', citations: [], error: `JSON parse error: ${msg}. Output starts with: ${jsonStr.substring(0, 200)}`, retryReason: 'malformed_json' }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { answer: '', citations: [], error: 'Model output is not a JSON object (expected {"answer": "...", "citations": [...]}).', retryReason: 'unknown_format' }
  }

  const obj = parsed as Record<string, unknown>

  const answer = typeof obj.answer === 'string' ? obj.answer.trim() : ''

  if (!answer) {
    return { answer: '', citations: [], error: 'Model returned an empty answer.', retryReason: 'empty_answer' }
  }

  const rawCitations = Array.isArray(obj.citations) ? obj.citations : []

  if (transcript.length > 0 && rawCitations.length === 0) {
    return { answer, citations: [], error: 'Model returned no citations from a transcript with content.', retryReason: 'no_citations' }
  }

  const validIds = new Set(transcript.map((seg) => seg.id))
  const idToStartMs = new Map(transcript.map((seg) => [seg.id, seg.startMs]))
  const idToEndMs = new Map(transcript.map((seg) => [seg.id, seg.endMs]))
  const idToText = new Map(transcript.map((seg) => [seg.id, seg.text]))

  const citations: SourceRange[] = []
  const skippedReasons: string[] = []

  for (const cit of rawCitations) {
    if (typeof cit !== 'object' || cit === null) {
      skippedReasons.push('non-object citation entry')
      continue
    }
    const c = cit as Record<string, unknown>

    const segmentId = String(c.segment_id ?? c.segmentId ?? '')
    const startMs = typeof c.startMs === 'number' ? c.startMs : NaN
    const endMs = typeof c.endMs === 'number' ? c.endMs : NaN

    if (!segmentId) {
      skippedReasons.push('citation missing segment_id')
      continue
    }

    if (!validIds.has(segmentId)) {
      skippedReasons.push(`citation references unknown segment_id "${segmentId}"`)
      continue
    }

    citations.push({
      segmentId,
      startMs: isNaN(startMs) ? (idToStartMs.get(segmentId) ?? 0) : startMs,
      endMs: isNaN(endMs) ? (idToEndMs.get(segmentId) ?? 0) : endMs,
      ...(idToText.has(segmentId) ? { text: idToText.get(segmentId) } : {}),
    })
  }

  if (transcript.length > 0 && citations.length === 0 && rawCitations.length > 0) {
    const reasonStr = skippedReasons.length > 0 ? ` Reasons: ${skippedReasons.join('; ')}` : ''
    return { answer, citations: [], error: `All citations were invalid.${reasonStr}`, retryReason: 'invalid_citations' }
  }

  return { answer, citations }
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

function buildMockAnswer(question: string, transcript: TranscriptSeg[]): ProjectAnswer | null {
  if (transcript.length === 0) return null

  const relevant = findRelevantSegment(question, transcript) ?? transcript[0]

  return {
    answer: `Based on the transcript, this topic is discussed starting at ${formatMs(relevant.startMs)}: "${relevant.text.substring(0, 120)}${relevant.text.length > 120 ? '...' : ''}"`,
    citations: [
      {
        segmentId: relevant.id,
        startMs: relevant.startMs,
        endMs: relevant.endMs,
        text: relevant.text,
      },
    ],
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

  const provider = getAnalysisProvider()
  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'

  let result: ProjectAnswer

  if (providerName === 'mock') {
    const mockResult = buildMockAnswer(question, project.transcript)
    if (!mockResult) {
      return { success: false, error: 'No relevant transcript segments found for the question.' }
    }
    result = mockResult
  } else {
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

    const maxTokens = Math.min(ANALYSIS_MAX_TOKENS, MAX_TOKENS_CAP)

    const providerResult = await provider.generate({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: buildLlamaPrompt(question, contextSegments),
      temperature: 0.3,
      maxTokens,
      responseMode: 'json',
    })

    let finalResult = providerResult

    if (!providerResult.success && isRetryableEmptyContent(providerResult.details)) {
      console.log('[answerProjectQuestion] First attempt returned reasoning-only content. Retrying with stronger no-thinking prompt.')
      const retryMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

      const retryResult = await provider.generate({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildReasoningRetryPrompt(question, contextSegments),
        temperature: 0.3,
        maxTokens: retryMaxTokens,
        responseMode: 'json',
      })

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

    if (!parsed.answer || (parsed.error && parsed.citations.length === 0)) {
      if (parsed.retryReason) {
        console.log(`[answerProjectQuestion] Parse error (${parsed.retryReason}): ${parsed.error}. Retrying with repair prompt.`)
        const repairMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

        const repairResult = await provider.generate({
          systemPrompt: SYSTEM_PROMPT,
          userPrompt: buildRepairPrompt(question, contextSegments),
          temperature: 0.3,
          maxTokens: repairMaxTokens,
          responseMode: 'json',
        })

        if (repairResult.success) {
          const repairParsed = parseAnswerModelOutput(repairResult.text, contextSegments)
          if (repairParsed.answer && repairParsed.citations.length > 0) {
            result = { answer: repairParsed.answer, citations: repairParsed.citations }
            return { success: true, result }
          }
          return { success: false, error: repairParsed.error ?? 'Repair attempt also failed to parse model output.' }
        }
        return { success: false, error: `Analysis provider failed on repair attempt: ${repairResult.error}` }
      }
      return { success: false, error: parsed.error ?? 'Failed to parse model answer output.' }
    }

    if (parsed.answer && parsed.citations.length === 0 && project.transcript.length > 0) {
      if (parsed.retryReason) {
        console.log(`[answerProjectQuestion] No citations (${parsed.retryReason}): ${parsed.error}. Retrying with repair prompt.`)
        const repairMaxTokens = Math.min(maxTokens * 2, MAX_TOKENS_CAP)

        const repairResult = await provider.generate({
          systemPrompt: SYSTEM_PROMPT,
          userPrompt: buildRepairPrompt(question, contextSegments),
          temperature: 0.3,
          maxTokens: repairMaxTokens,
          responseMode: 'json',
        })

        if (repairResult.success) {
          const repairParsed = parseAnswerModelOutput(repairResult.text, contextSegments)
          if (repairParsed.answer && repairParsed.citations.length > 0) {
            result = { answer: repairParsed.answer, citations: repairParsed.citations }
            return { success: true, result }
          }
          return { success: false, error: repairParsed.error ?? 'Repair attempt produced no valid citations.' }
        }
        return { success: false, error: `Analysis provider failed on repair attempt: ${repairResult.error}` }
      }
      return { success: false, error: parsed.error ?? 'Answer has no citations from a transcript with content.' }
    }

    result = { answer: parsed.answer, citations: parsed.citations }
  }

  return { success: true, result }
}

export { parseAnswerModelOutput }