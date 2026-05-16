import type { TranscriptSegment } from '@/lib/workbench/types'

export interface ContextSelection {
  segments: TranscriptSegment[]
  estimatedTokens: number
  strategy: 'full'
}

export interface ContextSelector {
  selectContext(
    segments: TranscriptSegment[],
    question: string,
    options?: ContextSelectorOptions,
  ): Promise<ContextSelection>
}

export interface ContextSelectorOptions {
  maxTokens?: number
}