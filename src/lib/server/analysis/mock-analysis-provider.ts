import type { AnalysisProvider, AnalysisInput, AnalysisOutcome } from './types'

export const mockAnalysisProvider: AnalysisProvider = {
  async generate(input: AnalysisInput): Promise<AnalysisOutcome> {
    if (input.userPrompt.toLowerCase().includes('analysis ok')) {
      return { success: true, text: 'analysis ok' }
    }
    return {
      success: true,
      text: `[mock analysis] System: ${input.systemPrompt} | User: ${input.userPrompt}`,
    }
  },
}