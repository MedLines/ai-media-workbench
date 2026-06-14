import { describe, expect, it } from 'vitest'
import { resolveOpenAIMaxCompletionTokens } from './openai-request-config'
import type { AnalysisInput } from './types'

const baseInput: AnalysisInput = {
  systemPrompt: 'system',
  userPrompt: 'user',
  maxTokens: 2048,
  responseMode: 'json',
}

describe('resolveOpenAIMaxCompletionTokens', () => {
  it('uses OPENAI_MAX_COMPLETION_TOKENS when set', () => {
    expect(
      resolveOpenAIMaxCompletionTokens(baseInput, 'gpt-5-nano-2025-08-07', 8192),
    ).toBe(8192)
  })

  it('applies GPT-5 JSON minimum when override is unset', () => {
    expect(
      resolveOpenAIMaxCompletionTokens(baseInput, 'gpt-5-nano-2025-08-07'),
    ).toBe(4096)
  })

  it('uses requested max tokens for non GPT-5 models', () => {
    expect(
      resolveOpenAIMaxCompletionTokens(baseInput, 'gpt-4o-mini'),
    ).toBe(2048)
  })
})
