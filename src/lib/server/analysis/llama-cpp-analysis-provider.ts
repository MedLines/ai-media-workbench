import type { AnalysisProvider, AnalysisInput, AnalysisOutcome } from './types'

const LLAMA_CPP_BASE_URL = process.env.LLAMA_CPP_BASE_URL ?? 'http://localhost:8033/v1'
const LLAMA_CPP_MODEL = process.env.LLAMA_CPP_MODEL ?? ''

export const llamaCppAnalysisProvider: AnalysisProvider = {
  async generate(input: AnalysisInput): Promise<AnalysisOutcome> {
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

    let completionResponse: Response
    try {
      completionResponse = await fetch(`${LLAMA_CPP_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: input.systemPrompt },
            { role: 'user', content: input.userPrompt },
          ],
          temperature,
          max_tokens: maxTokens,
        }),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { success: false, error: `Generation request failed: ${msg}` }
    }

    if (!completionResponse.ok) {
      const body = await completionResponse.text().catch(() => '')
      return { success: false, error: `Generation failed (HTTP ${completionResponse.status}): ${body}` }
    }

    let completionPayload: { choices?: { message?: { content?: string } }[] }
    try {
      completionPayload = await completionResponse.json()
    } catch {
      return { success: false, error: 'Completion response is not valid JSON' }
    }

    const content = completionPayload.choices?.[0]?.message?.content
    if (!content) {
      return { success: false, error: `No content in completion response: ${JSON.stringify(completionPayload)}` }
    }

    return { success: true, text: content }
  },
}