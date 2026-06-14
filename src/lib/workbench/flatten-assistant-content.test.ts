import { describe, expect, it } from 'vitest'
import { getAssistantQaCitations, mergeCitationRanges } from './flatten-assistant-content'

describe('mergeCitationRanges', () => {
  it('deduplicates and sorts by start time', () => {
    const result = mergeCitationRanges([
      { segmentId: 'seg-b', startMs: 5000, endMs: 10000 },
      { segmentId: 'seg-a', startMs: 0, endMs: 5000 },
      { segmentId: 'seg-a', startMs: 0, endMs: 5000 },
    ])

    expect(result.ranges).toHaveLength(2)
    expect(result.ranges[0].segmentId).toBe('seg-a')
    expect(result.ranges[1].segmentId).toBe('seg-b')
  })
})

describe('getAssistantQaCitations', () => {
  it('returns deduplicated top-level citations for structured answers', () => {
    const citations = getAssistantQaCitations({
      kind: 'blocks',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Summary',
          citations: { ranges: [{ segmentId: 'seg-a', startMs: 0, endMs: 5000 }] },
        },
        {
          kind: 'list',
          items: ['Point'],
          citations: { ranges: [{ segmentId: 'seg-a', startMs: 0, endMs: 5000 }] },
        },
      ],
      citations: {
        ranges: [
          { segmentId: 'seg-a', startMs: 0, endMs: 5000 },
          { segmentId: 'seg-b', startMs: 5000, endMs: 10000 },
        ],
      },
    })

    expect(citations.ranges).toHaveLength(2)
  })

  it('falls back to block citations when top-level citations are empty', () => {
    const citations = getAssistantQaCitations({
      kind: 'blocks',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Summary',
          citations: { ranges: [{ segmentId: 'seg-a', startMs: 0, endMs: 5000 }] },
        },
        {
          kind: 'quote',
          text: 'Quote',
          citations: { ranges: [{ segmentId: 'seg-a', startMs: 0, endMs: 5000 }] },
        },
      ],
      citations: { ranges: [] },
    })

    expect(citations.ranges).toHaveLength(1)
    expect(citations.ranges[0].segmentId).toBe('seg-a')
  })
})
