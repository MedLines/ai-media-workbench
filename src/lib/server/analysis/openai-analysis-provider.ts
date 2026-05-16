import type { AnalysisProvider, AnalysisInput, AnalysisOutcome } from './types'

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? ''
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini'
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1'

interface OpenAIChoice {
  message?: {
    content?: string | null
  }
  finish_reason?: string
}

async function innerGenerate(input: AnalysisInput): Promise<AnalysisOutcome> {
  if (!OPENAI_API_KEY) {
    return { success: false, error: 'OPENAI_API_KEY is not set.' }
  }

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: input.systemPrompt },
    { role: 'user', content: input.userPrompt },
  ]

  const temperature = input.temperature ?? 0.3
  const maxTokens = input.maxTokens ?? 512

  const body: Record<string, unknown> = {
    model: OPENAI_MODEL,
    messages,
    temperature,
    max_tokens: maxTokens,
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
    return { success: false, error: `OpenAI request failed: ${msg}` }
  }

  if (!response.ok) {
    const respBody = await response.text().catch(() => '')
    return { success: false, error: `OpenAI API error (HTTP ${response.status}): ${respBody.slice(0, 500)}` }
  }

  let payload: { choices?: OpenAIChoice[] }
  try {
    payload = await response.json()
  } catch {
    return { success: false, error: 'OpenAI response is not valid JSON.' }
  }

  const choice = payload.choices?.[0]
  if (!choice) {
    return { success: false, error: 'No choices in OpenAI response.' }
  }

  const content = choice.message?.content
  if (!content || content.trim().length === 0) {
    return {
      success: false,
      error: choice.finish_reason === 'length'
        ? 'OpenAI exhausted output tokens before producing content. Increase maxTokens or shorten the prompt.'
        : 'OpenAI returned empty content.',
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