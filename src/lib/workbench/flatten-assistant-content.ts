import type { AssistantQaContent, SourceCitation } from './types'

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
  if ('kind' in content && content.kind === 'blocks') return content.citations
  return 'citations' in content ? content.citations : { ranges: [] }
}
