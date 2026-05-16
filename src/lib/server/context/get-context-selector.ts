import type { ContextSelector, ContextStrategy } from './types'
import { FullTranscriptContextSelector } from './full-transcript-context-selector'
import { KeywordContextSelector } from './keyword-context-selector'

const VALID_STRATEGIES: ContextStrategy[] = ['full', 'keyword']

export function getContextSelector(strategy?: string): ContextSelector {
  const resolved = (strategy ?? process.env.CONTEXT_STRATEGY ?? 'full') as ContextStrategy

  if (!VALID_STRATEGIES.includes(resolved)) {
    console.warn(
      `Unknown CONTEXT_STRATEGY "${resolved}". Valid values: ${VALID_STRATEGIES.join(', ')}. Falling back to "full".`,
    )
    return new FullTranscriptContextSelector()
  }

  switch (resolved) {
    case 'keyword':
      return new KeywordContextSelector()
    case 'full':
    default:
      return new FullTranscriptContextSelector()
  }
}