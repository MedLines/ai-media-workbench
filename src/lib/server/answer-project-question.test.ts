import { describe, expect, it } from 'vitest'
import { parseAnswerModelOutput, validateCitations } from './answer-project-question'

const sampleTranscript = [
  { id: 'seg-a', startMs: 0, endMs: 5000, text: 'Hello and welcome.' },
  { id: 'seg-b', startMs: 5000, endMs: 15000, text: 'We discuss topics here.' },
  { id: 'seg-c', startMs: 15000, endMs: 30000, text: 'Creativity is the focus.' },
]

describe('parseAnswerModelOutput', () => {
  it('parses a valid blocks payload', () => {
    const json = JSON.stringify({
      blocks: [
        { type: 'paragraph', text: 'Summary.', citations: [{ segment_id: 'seg-a', startMs: 0, endMs: 5000 }] },
        { type: 'quote', text: 'Exact words.', attribution: 'Host', citations: [{ segment_id: 'seg-b', startMs: 5000, endMs: 15000 }] },
        { type: 'list', items: ['One', 'Two'], citations: [{ segment_id: 'seg-c', startMs: 15000, endMs: 30000 }] },
      ],
    })

    const parsed = parseAnswerModelOutput(json, sampleTranscript)
    expect(parsed.retryReason).toBeUndefined()
    expect(parsed.structured?.blocks).toHaveLength(3)
    expect(parsed.structured?.blocks[1]).toMatchObject({ kind: 'quote', attribution: 'Host' })
    expect(parsed.structured?.citations.ranges).toHaveLength(3)
  })

  it('wraps legacy answer payload as a paragraph block without retry', () => {
    const json = JSON.stringify({
      answer: 'Legacy answer text.',
      citations: [{ segment_id: 'seg-c', startMs: 15000, endMs: 30000 }],
    })

    const parsed = parseAnswerModelOutput(json, sampleTranscript)
    expect(parsed.retryReason).toBeUndefined()
    expect(parsed.structured?.blocks).toHaveLength(1)
    expect(parsed.structured?.blocks[0]).toMatchObject({
      kind: 'paragraph',
      text: 'Legacy answer text.',
    })
  })

  it('rejects unknown block types', () => {
    const json = JSON.stringify({
      blocks: [{ type: 'table', text: 'Cells', citations: [{ segment_id: 'seg-a', startMs: 0, endMs: 5000 }] }],
    })

    const parsed = parseAnswerModelOutput(json, sampleTranscript)
    expect(parsed.structured).toBeNull()
    expect(parsed.retryReason).toBe('unknown_format')
  })

  it('drops hallucinated segment ids inside a block but keeps the block', () => {
    const json = JSON.stringify({
      blocks: [
        {
          type: 'paragraph',
          text: 'Still valid.',
          citations: [
            { segment_id: 'seg-unknown', startMs: 0, endMs: 5000 },
            { segment_id: 'seg-a', startMs: 0, endMs: 5000 },
          ],
        },
      ],
    })

    const parsed = parseAnswerModelOutput(json, sampleTranscript)
    expect(parsed.structured?.blocks).toHaveLength(1)
    expect(parsed.structured?.citations.ranges).toHaveLength(1)
    expect(parsed.structured?.citations.ranges[0].segmentId).toBe('seg-a')
  })

  it('rejects an empty blocks array', () => {
    const parsed = parseAnswerModelOutput(JSON.stringify({ blocks: [] }), sampleTranscript)
    expect(parsed.structured).toBeNull()
    expect(parsed.retryReason).toBe('empty_answer')
  })

  it('resolves citations by timestamp when segment_id is wrong', () => {
    const { citations } = validateCitations(
      [{ segment_id: 'seg-01', startMs: 5000, endMs: 15000 }],
      sampleTranscript,
    )
    expect(citations).toHaveLength(1)
    expect(citations[0].segmentId).toBe('seg-b')
  })

  it('resolves citations by numeric segment index', () => {
    const { citations } = validateCitations(
      [{ segment_id: '2', startMs: 15000, endMs: 30000 }],
      sampleTranscript,
    )
    expect(citations).toHaveLength(1)
    expect(citations[0].segmentId).toBe('seg-c')
  })
})
