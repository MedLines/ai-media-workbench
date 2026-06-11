import { describe, expect, it } from 'vitest'
import { parseExtractedItemsModelOutput } from './generate-extracted-items'

const transcript = Array.from({ length: 10 }, (_, i) => ({
  id: `seg-${i + 1}`,
  startMs: i * 60000,
  endMs: (i + 1) * 60000,
  text: `Segment ${i + 1} content about topic ${i + 1}.`,
}))

describe('parseExtractedItemsModelOutput', () => {
  it('returns unknown_format when output has no JSON', () => {
    const result = parseExtractedItemsModelOutput('No JSON here, just prose.', transcript)
    expect(result.retryReason).toBe('unknown_format')
    expect(result.error).toBeDefined()
    expect(result.items).toHaveLength(0)
  })

  it('returns malformed_json for invalid JSON', () => {
    const result = parseExtractedItemsModelOutput('{"items": [1,2,]}', transcript)
    expect(result.retryReason).toBe('malformed_json')
    expect(result.error).toBeDefined()
    expect(result.items).toHaveLength(0)
  })

  it('returns single_object for a lone item object', () => {
    const result = parseExtractedItemsModelOutput(
      '{"type":"quote","title":"T","content":"C","segment_id":"seg-1"}',
      transcript,
    )
    expect(result.retryReason).toBe('single_object')
    expect(result.error).toBeDefined()
    expect(result.items).toHaveLength(0)
  })

  it('returns wrong_count for an empty items array', () => {
    const result = parseExtractedItemsModelOutput('{"items": []}', transcript)
    expect(result.retryReason).toBe('wrong_count')
    expect(result.error).toBeDefined()
    expect(result.items).toHaveLength(0)
  })

  it('parses a valid items payload', () => {
    const payload = JSON.stringify({
      items: [
        {
          type: 'quote',
          title: 'Notable quote',
          content: 'A memorable line from the discussion.',
          segment_id: 'seg-1',
          timestamp: 0,
        },
        {
          type: 'insight',
          title: 'Key insight',
          content: 'An important takeaway from the middle section.',
          segment_id: 'seg-5',
          timestamp: 240000,
        },
        {
          type: 'key_moment',
          title: 'Turning point',
          content: 'A pivotal moment near the end.',
          segment_id: 'seg-10',
          timestamp: 540000,
        },
      ],
    })
    const result = parseExtractedItemsModelOutput(payload, transcript)
    expect(result.error).toBeUndefined()
    expect(result.retryReason).toBeUndefined()
    expect(result.items).toHaveLength(3)
  })
})
