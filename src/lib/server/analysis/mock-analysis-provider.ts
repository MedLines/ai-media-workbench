import type { AnalysisProvider, AnalysisInput, AnalysisOutcome } from './types'

const MOCK_BLOCKS_JSON = JSON.stringify({
  blocks: [
    {
      type: 'paragraph',
      text: 'The transcript discusses creativity and how machines may or may not be truly creative.',
      citations: [{ segment_id: 'seg-01', startMs: 5000, endMs: 12000 }],
    },
    {
      type: 'quote',
      text: 'Some argue that AI is just recombining existing patterns without understanding.',
      attribution: 'Host',
      citations: [{ segment_id: 'seg-02', startMs: 12000, endMs: 20000 }],
    },
    {
      type: 'list',
      items: ['Pattern recombination is one view', 'Others see novelty in AI-generated art'],
      citations: [{ segment_id: 'seg-03', startMs: 20000, endMs: 28000 }],
    },
  ],
})

function isQaPrompt(input: AnalysisInput): boolean {
  return input.systemPrompt.includes('Q&A assistant') || input.userPrompt.includes('Question:')
}

export const mockAnalysisProvider: AnalysisProvider = {
  async generate(input: AnalysisInput): Promise<AnalysisOutcome> {
    if (input.userPrompt.toLowerCase().includes('analysis ok')) {
      return { success: true, text: 'analysis ok' }
    }
    if (isQaPrompt(input)) {
      return { success: true, text: MOCK_BLOCKS_JSON }
    }
    return {
      success: true,
      text: `[mock analysis] System: ${input.systemPrompt} | User: ${input.userPrompt}`,
    }
  },
}
