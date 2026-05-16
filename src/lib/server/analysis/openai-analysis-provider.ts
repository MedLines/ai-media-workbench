import type { AnalysisProvider, AnalysisInput, AnalysisOutcome } from './types'

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? ''
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini'
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1'
const OPENAI_MAX_COMPLETION_TOKENS = process.env.OPENAI_MAX_COMPLETION_TOKENS
  ? parseInt(process.env.OPENAI_MAX_COMPLETION_TOKENS, 10)
  : undefined

const GPT5_MIN_TOKENS_TEXT = 2048
const GPT5_MIN_TOKENS_JSON = 4096

interface OpenAIChoice {
  message?: {
    content?: string | null
  }
  finish_reason?: string
}

async function innerGenerate(input: AnalysisInput): Promise<AnalysisOutcome> {
  if (!OPENAI_API_KEY) {
    return { success: false, error: '[openai] OPENAI_API_KEY is not set.' }
  }

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: input.systemPrompt },
    { role: 'user', content: input.userPrompt },
  ]

  const isGpt5 = OPENAI_MODEL.startsWith('gpt-5')

  let maxCompletionTokens: number
  if (OPENAI_MAX_COMPLETION_TOKENS != null) {
    maxCompletionTokens = OPENAI_MAX_COMPLETION_TOKENS
  } else {
    const requested = input.maxTokens ?? 512
    if (isGpt5) {
      const minTokens = input.responseMode === 'json' ? GPT5_MIN_TOKENS_JSON : GPT5_MIN_TOKENS_TEXT
      maxCompletionTokens = Math.max(requested, minTokens)
    } else {
      maxCompletionTokens = requested
    }
  }

  const body: Record<string, unknown> = {
    model: OPENAI_MODEL,
    messages,
    max_completion_tokens: maxCompletionTokens,
  }

  if (!isGpt5) {
    body.temperature = input.temperature ?? 0.3
  }

  if (input.responseMode === 'json') {
    body.response_format = { type: 'json_object' }
  }

  let response: Response
  try {
    response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify(body),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: `[openai/${OPENAI_MODEL}] Request failed: ${msg}` }
  }

  if (!response.ok) {
    const respBody = await response.text().catch(() => '')
    return { success: false, error: `[openai/${OPENAI_MODEL}] API error (HTTP ${response.status}): ${respBody.slice(0, 500)}` }
  }

  let payload: { choices?: OpenAIChoice[] }
  try {
    payload = await response.json()
  } catch {
    return { success: false, error: `[openai/${OPENAI_MODEL}] Response is not valid JSON.` }
  }

  const choice = payload.choices?.[0]
  if (!choice) {
    return { success: false, error: `[openai/${OPENAI_MODEL}] No choices in response.` }
  }

  const content = choice.message?.content
  if (!content || content.trim().length === 0) {
    const budgetHint = isGpt5
      ? `Try increasing OPENAI_MAX_COMPLETION_TOKENS or use CONTEXT_STRATEGY=keyword to reduce prompt size.`
      : `Increase maxTokens or shorten the prompt.`
    return {
      success: false,
      error: choice.finish_reason === 'length'
        ? `[openai/${OPENAI_MODEL}] max_completion_tokens (${maxCompletionTokens}) exhausted before visible content was produced. ${budgetHint}`
        : `[openai/${OPENAI_MODEL}] Returned empty content.`,
      details: { finishReason: choice.finish_reason, emptyContent: true },
    }
  }

  return { success: true, text: content }
}

export const openaiAnalysisProvider: AnalysisProvider = {
  async generate(input: AnalysisInput): Promise<AnalysisOutcome> {
    return innerGenerate(input)
  },
}

export { innerGenerate as _innerGenerate }