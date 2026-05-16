import type { TranscriptSegment } from '@/lib/workbench/types'
import type { ContextSelection, ContextSelector, ContextSelectorOptions } from './types'

const CHARS_PER_TOKEN = 4
const MAX_SEGMENTS = 120

function estimateTokens(segments: TranscriptSegment[]): number {
  let totalChars = 0
  for (const seg of segments) {
    totalChars += seg.id.length + 1
    totalChars += String(seg.startMs).length + 1
    totalChars += String(seg.endMs).length + 1
    if (seg.speaker) totalChars += seg.speaker.length + 1
    totalChars += seg.text.length + 1
  }
  return Math.ceil(totalChars / CHARS_PER_TOKEN)
}

export class FullTranscriptContextSelector implements ContextSelector {
  async selectContext(
    segments: TranscriptSegment[],
    _question: string,
    options?: ContextSelectorOptions,
  ): Promise<ContextSelection> {
    const limit = options?.maxTokens ? Math.min(options.maxTokens, MAX_SEGMENTS) : MAX_SEGMENTS
    const selected = segments.slice(0, limit)
    const estimatedTokens = estimateTokens(selected)

    return {
      segments: selected,
      estimatedTokens,
      strategy: 'full',
    }
  }
}