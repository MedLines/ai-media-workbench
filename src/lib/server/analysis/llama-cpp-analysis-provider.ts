import type { AnalysisProvider, AnalysisInput, AnalysisOutcome, AnalysisProviderErrorDetails } from './types'

const LLAMA_CPP_BASE_URL = process.env.LLAMA_CPP_BASE_URL ?? 'http://localhost:8033/v1'
const LLAMA_CPP_MODEL = process.env.LLAMA_CPP_MODEL ?? ''

interface CompletionChoice {
  message?: {
    content?: string
    reasoning_content?: string
  }
  finish_reason?: string
}

function classifyEmptyContent(
  content: string | undefined,
  choice: CompletionChoice,
): AnalysisOutcome {
  const finishReason = choice.finish_reason
  const reasoningContent = choice.message?.reasoning_content
  const hasReasoning = typeof reasoningContent === 'string' && reasoningContent.length > 0

  const details: AnalysisProviderErrorDetails = {
    finishReason,
    hasReasoningContent: hasReasoning,
    emptyContent: true,
  }

  if (finishReason === 'length') {
    return {
      success: false,
      error: 'Model exhausted output tokens before producing final content. Increase ANALYSIS_MAX_TOKENS, shorten the transcript, or run llama.cpp with reasoning disabled.',
      details,
    }
  }

  if (hasReasoning) {
    return {
      success: false,
      error: 'Model produced reasoning_content but no final assistant content. Disable reasoning/thinking mode for structured JSON tasks, or start llama.cpp with --reasoning-budget 0.',
      details,
    }
  }

  return {
    success: false,
    error: 'No content in completion response.',
    details,
  }
}

async function innerGenerate(input: AnalysisInput): Promise<AnalysisOutcome> {
  const modelsUrl = `${LLAMA_CPP_BASE_URL}/models`

  let modelsResponse: Response
  try {
    modelsResponse = await fetch(modelsUrl)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: `Could not reach llama.cpp server at ${LLAMA_CPP_BASE_URL}: ${msg}` }
  }

  if (!modelsResponse.ok) {
    const body = await modelsResponse.text().catch(() => '')
    return { success: false, error: `Failed to list models (HTTP ${modelsResponse.status}): ${body}` }
  }

  let modelsPayload: { data?: { id: string }[] }
  try {
    modelsPayload = await modelsResponse.json()
  } catch {
    return { success: false, error: 'Models response is not valid JSON' }
  }

  const modelIds = (modelsPayload.data ?? []).map((m) => m.id)
  if (modelIds.length === 0) {
    return { success: false, error: 'No models available on the llama.cpp server' }
  }

  const model = LLAMA_CPP_MODEL || modelIds[0]

  const temperature = input.temperature ?? 0
  const maxTokens = input.maxTokens ?? 512

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: input.systemPrompt },
    { role: 'user', content: input.userPrompt },
  ]

  const body: Record<string, unknown> = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
  }

  if (input.responseMode === 'json') {
    body.response_format = { type: 'json_object' }
  }

  let completionResponse: Response
  try {
    completionResponse = await fetch(`${LLAMA_CPP_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: `Generation request failed: ${msg}` }
  }

  if (!completionResponse.ok) {
    const respBody = await completionResponse.text().catch(() => '')
    return { success: false, error: `Generation failed (HTTP ${completionResponse.status}): ${respBody}` }
  }

  let completionPayload: { choices?: CompletionChoice[] }
  try {
    completionPayload = await completionResponse.json()
  } catch {
    return { success: false, error: 'Completion response is not valid JSON' }
  }

  const choice = completionPayload.choices?.[0]
  if (!choice) {
    return { success: false, error: 'No choices in completion response.' }
  }

  const content = choice.message?.content
  if (!content || content.trim().length === 0) {
    return classifyEmptyContent(content, choice)
  }

  return { success: true, text: content }
}

export const llamaCppAnalysisProvider: AnalysisProvider = {
  async generate(input: AnalysisInput): Promise<AnalysisOutcome> {
    return innerGenerate(input)
  },
}

export { innerGenerate as _innerGenerate }