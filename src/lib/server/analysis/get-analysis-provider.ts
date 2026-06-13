import type { AnalysisProvider } from './types'
import { mockAnalysisProvider } from './mock-analysis-provider'
import { llamaCppAnalysisProvider } from './llama-cpp-analysis-provider'
import { openaiAnalysisProvider } from './openai-analysis-provider'
import { resolveAnalysisProvider } from '@/lib/server/config/provider-config'

export function getAnalysisProvider(): AnalysisProvider {
  const status = resolveAnalysisProvider()

  for (const warning of status.warnings) {
    console.warn(warning)
  }

  switch (status.resolved) {
    case 'openai':
      return openaiAnalysisProvider
    case 'llama-cpp':
      return llamaCppAnalysisProvider
    case 'mock':
    default:
      return mockAnalysisProvider
  }
}
