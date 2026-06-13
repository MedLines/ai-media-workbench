import type { ContextSelector } from './types'
import { FullTranscriptContextSelector } from './full-transcript-context-selector'
import { KeywordContextSelector } from './keyword-context-selector'
import { resolveContextStrategy, resolveContextStrategyFromValue } from '@/lib/server/config/provider-config'

export function getContextSelector(strategy?: string): ContextSelector {
  const status = strategy !== undefined
    ? resolveContextStrategyFromValue(strategy)
    : resolveContextStrategy()

  for (const warning of status.warnings) {
    console.warn(warning)
  }

  switch (status.resolved) {
    case 'keyword':
      return new KeywordContextSelector()
    case 'full':
    default:
      return new FullTranscriptContextSelector()
  }
}
