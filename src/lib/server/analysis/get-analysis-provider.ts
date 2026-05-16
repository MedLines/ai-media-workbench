import type { AnalysisProvider } from './types'
import { mockAnalysisProvider } from './mock-analysis-provider'
import { llamaCppAnalysisProvider } from './llama-cpp-analysis-provider'
import { openaiAnalysisProvider } from './openai-analysis-provider'

type ProviderName = 'mock' | 'llama-cpp' | 'openai'

const VALID_PROVIDERS: ProviderName[] = ['mock', 'llama-cpp', 'openai']

export function getAnalysisProvider(): AnalysisProvider {
  const raw = process.env.ANALYSIS_PROVIDER ?? 'mock'

  if (!VALID_PROVIDERS.includes(raw as ProviderName)) {
    console.warn(`Unknown ANALYSIS_PROVIDER "${raw}". Valid values: ${VALID_PROVIDERS.join(', ')}. Falling back to "mock".`)
    return mockAnalysisProvider
  }

  switch (raw as ProviderName) {
    case 'openai':
      if (!process.env.OPENAI_API_KEY) {
        console.warn('ANALYSIS_PROVIDER=openai but OPENAI_API_KEY is not set. Falling back to "mock".')
        return mockAnalysisProvider
      }
      return openaiAnalysisProvider
    case 'llama-cpp':
      return llamaCppAnalysisProvider
    case 'mock':
    default:
      return mockAnalysisProvider
  }
}