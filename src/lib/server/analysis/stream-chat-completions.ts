import type { AnalysisInput } from './types'
import { resolveOpenAIMaxCompletionTokens } from './openai-request-config'

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? ''
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini'
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1'
const LLAMA_CPP_BASE_URL = process.env.LLAMA_CPP_BASE_URL ?? 'http://localhost:8033/v1'
const LLAMA_CPP_MODEL = process.env.LLAMA_CPP_MODEL ?? ''

export interface StreamChatCompletionResult {
  text: string
  finishReason?: string
}

interface StreamChoiceChunk {
  choices?: Array<{
    delta?: {
      content?: string | null
      reasoning_content?: string | null
      refusal?: string | null
    }
    finish_reason?: string | null
  }>
}

interface ParsedStreamEvent {
  delta?: string
  finishReason?: string
  refusal?: string
  sawReasoning: boolean
}

function collectSseDataEvents(buffer: string): { events: string[]; remainder: string } {
  const events: string[] = []
  let remainder = buffer
  let boundary = remainder.indexOf('\n\n')

  while (boundary !== -1) {
    const rawEvent = remainder.slice(0, boundary)
    remainder = remainder.slice(boundary + 2)
    for (const line of rawEvent.split('\n')) {
      if (line.startsWith('data:')) {
        events.push(line.slice(5).trim())
      }
    }
    boundary = remainder.indexOf('\n\n')
  }

  return { events, remainder }
}

function flushSseRemainder(buffer: string): string[] {
  const events: string[] = []
  for (const line of buffer.split('\n')) {
    if (line.startsWith('data:')) {
      events.push(line.slice(5).trim())
    }
  }
  return events
}

function parseStreamEvent(eventData: string): ParsedStreamEvent | null {
  if (eventData === '[DONE]') return null

  let payload: StreamChoiceChunk
  try {
    payload = JSON.parse(eventData) as StreamChoiceChunk
  } catch {
    return null
  }

  const choice = payload.choices?.[0]
  const delta = choice?.delta
  const content = typeof delta?.content === 'string' && delta.content.length > 0
    ? delta.content
    : undefined

  return {
    delta: content,
    finishReason: choice?.finish_reason ?? undefined,
    refusal: typeof delta?.refusal === 'string' ? delta.refusal : undefined,
    sawReasoning: typeof delta?.reasoning_content === 'string' && delta.reasoning_content.length > 0,
  }
}

async function resolveLlamaModel(): Promise<string> {
  if (LLAMA_CPP_MODEL) return LLAMA_CPP_MODEL

  const response = await fetch(`${LLAMA_CPP_BASE_URL}/models`)
  if (!response.ok) {
    throw new Error(`Failed to list llama.cpp models (HTTP ${response.status}).`)
  }

  const payload = (await response.json()) as { data?: Array<{ id: string }> }
  const model = payload.data?.[0]?.id
  if (!model) {
    throw new Error('No models available on the llama.cpp server.')
  }
  return model
}

async function buildStreamRequest(input: AnalysisInput): Promise<{
  url: string
  headers: Record<string, string>
  body: Record<string, unknown>
  maxCompletionTokens: number
}> {
  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'
  const messages = [
    { role: 'system', content: input.systemPrompt },
    { role: 'user', content: input.userPrompt },
  ]

  if (providerName === 'llama-cpp') {
    const model = await resolveLlamaModel()
    const maxCompletionTokens = input.maxTokens ?? 512
    return {
      url: `${LLAMA_CPP_BASE_URL}/chat/completions`,
      headers: { 'Content-Type': 'application/json' },
      maxCompletionTokens,
      body: {
        model,
        messages,
        temperature: input.temperature ?? 0,
        max_tokens: maxCompletionTokens,
        stream: true,
        ...(input.responseMode === 'json' ? { response_format: { type: 'json_object' } } : {}),
      },
    }
  }

  if (!OPENAI_API_KEY) {
    throw new Error('[openai] OPENAI_API_KEY is not set.')
  }

  const maxCompletionTokens = resolveOpenAIMaxCompletionTokens(input, OPENAI_MODEL)

  const body: Record<string, unknown> = {
    model: OPENAI_MODEL,
    messages,
    max_completion_tokens: maxCompletionTokens,
    stream: true,
  }

  if (!OPENAI_MODEL.startsWith('gpt-5')) {
    body.temperature = input.temperature ?? 0.3
  }
  if (input.responseMode === 'json') {
    body.response_format = { type: 'json_object' }
  }

  return {
    url: `${OPENAI_BASE_URL}/chat/completions`,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    maxCompletionTokens,
    body,
  }
}

function buildEmptyStreamError(
  finishReason: string | undefined,
  sawReasoning: boolean,
  maxCompletionTokens: number,
): string {
  if (finishReason === 'length') {
    return `Streaming response hit max_completion_tokens (${maxCompletionTokens}) before any visible answer tokens were produced. Increase OPENAI_MAX_COMPLETION_TOKENS or switch to gpt-4o-mini for faster streaming.`
  }
  if (sawReasoning) {
    return 'Streaming response produced reasoning content but no final answer tokens. Disable reasoning mode or use a non-reasoning model for structured JSON tasks.'
  }
  return 'Streaming response returned empty content.'
}

export async function* streamChatCompletion(
  input: AnalysisInput,
): AsyncGenerator<string, StreamChatCompletionResult, void> {
  const { url, headers, body, maxCompletionTokens } = await buildStreamRequest(input)

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const respBody = await response.text().catch(() => '')
    throw new Error(`Streaming request failed (HTTP ${response.status}): ${respBody.slice(0, 500)}`)
  }

  if (!response.body) {
    throw new Error('Streaming response has no body.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let text = ''
  let finishReason: string | undefined
  let sawReasoning = false
  let refusal: string | undefined

  const handleEvents = function* (events: string[]): Generator<string> {
    for (const eventData of events) {
      const parsed = parseStreamEvent(eventData)
      if (!parsed) continue
      if (parsed.sawReasoning) sawReasoning = true
      if (parsed.finishReason) finishReason = parsed.finishReason
      if (parsed.refusal) refusal = parsed.refusal
      if (parsed.delta) {
        text += parsed.delta
        yield parsed.delta
      }
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (value) {
      buffer += decoder.decode(value, { stream: true })
    }

    const { events, remainder } = collectSseDataEvents(buffer)
    buffer = remainder
    for (const delta of handleEvents(events)) {
      yield delta
    }

    if (done) {
      for (const delta of handleEvents(flushSseRemainder(buffer))) {
        yield delta
      }
      break
    }
  }

  if (refusal?.trim()) {
    throw new Error(`Model refused the request: ${refusal.trim()}`)
  }

  if (!text.trim()) {
    throw new Error(buildEmptyStreamError(finishReason, sawReasoning, maxCompletionTokens))
  }

  return { text, finishReason }
}
