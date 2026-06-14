import type { AssistantQaContent, SourceCitation, SourceRange } from './types'

function citationKey(range: SourceRange): string {
  return `${range.segmentId}:${range.startMs}:${range.endMs}`
}

export function mergeCitationRanges(ranges: SourceRange[]): SourceCitation {
  const seen = new Set<string>()
  const merged: SourceRange[] = []
  for (const range of ranges) {
    const key = citationKey(range)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(range)
  }
  merged.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs)
  return { ranges: merged }
}

export function flattenAssistantQaText(content: AssistantQaContent): string {
  if (typeof content === 'string') return content
  if ('kind' in content && content.kind === 'blocks') {
    return content.blocks
      .map((block) => {
        if (block.kind === 'list') return block.items.join('; ')
        return block.text
      })
      .join('\n\n')
  }
  return 'text' in content ? content.text : ''
}

export function getAssistantQaCitations(content: AssistantQaContent): SourceCitation {
  if (typeof content === 'string') return { ranges: [] }
  if ('kind' in content && content.kind === 'blocks') {
    if (content.citations.ranges.length > 0) {
      return mergeCitationRanges(content.citations.ranges)
    }
    const fromBlocks: SourceRange[] = []
    for (const block of content.blocks) {
      if (block.citations?.ranges.length) {
        fromBlocks.push(...block.citations.ranges)
      }
    }
    return mergeCitationRanges(fromBlocks)
  }
  return 'citations' in content ? mergeCitationRanges(content.citations.ranges) : { ranges: [] }
}
