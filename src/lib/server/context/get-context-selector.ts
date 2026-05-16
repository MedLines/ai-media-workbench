import type { ContextSelector } from './types'
import { FullTranscriptContextSelector } from './full-transcript-context-selector'

type ContextStrategy = 'full'

const VALID_STRATEGIES: ContextStrategy[] = ['full']

export function getContextSelector(strategy?: string): ContextSelector {
  const resolved = (strategy ?? process.env.CONTEXT_STRATEGY ?? 'full') as ContextStrategy

  if (!VALID_STRATEGIES.includes(resolved)) {
    console.warn(
      `Unknown CONTEXT_STRATEGY "${resolved}". Valid values: ${VALID_STRATEGIES.join(', ')}. Falling back to "full".`,
    )
    return new FullTranscriptContextSelector()
  }

  return new FullTranscriptContextSelector()
}