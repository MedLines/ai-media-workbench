import type { AnalysisInput } from './types'

const OPENAI_MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini'
const OPENAI_MAX_COMPLETION_TOKENS = process.env.OPENAI_MAX_COMPLETION_TOKENS
  ? parseInt(process.env.OPENAI_MAX_COMPLETION_TOKENS, 10)
  : undefined

const GPT5_MIN_TOKENS_TEXT = 2048
const GPT5_MIN_TOKENS_JSON = 4096

export function isGpt5OpenAIModel(model = OPENAI_MODEL): boolean {
  return model.startsWith('gpt-5')
}

export function resolveOpenAIMaxCompletionTokens(
  input: AnalysisInput,
  model = OPENAI_MODEL,
  overrideMaxCompletionTokens = OPENAI_MAX_COMPLETION_TOKENS,
): number {
  if (overrideMaxCompletionTokens != null) {
    return overrideMaxCompletionTokens
  }

  const requested = input.maxTokens ?? 512
  if (isGpt5OpenAIModel(model)) {
    const minTokens = input.responseMode === 'json' ? GPT5_MIN_TOKENS_JSON : GPT5_MIN_TOKENS_TEXT
    return Math.max(requested, minTokens)
  }

  return requested
}
