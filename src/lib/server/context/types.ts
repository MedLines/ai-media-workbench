import type { TranscriptSegment } from '@/lib/workbench/types'

export type ContextStrategy = 'full' | 'keyword'

export interface ContextSelection {
  segments: TranscriptSegment[]
  estimatedTokens: number
  strategy: ContextStrategy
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
  projectId?: string
}