import { describe, expect, it } from 'vitest'
import { parseStreamingAnswerSnapshot } from './parse-streaming-answer'

describe('parseStreamingAnswerSnapshot', () => {
  it('returns empty snapshot before blocks array starts', () => {
    expect(parseStreamingAnswerSnapshot('{"kind":')).toEqual({
      blocks: [],
      hasStarted: false,
    })
  })

  it('extracts a partial paragraph block while streaming', () => {
    const partial = '{"blocks":[{"type":"paragraph","text":"Hello wor'
    expect(parseStreamingAnswerSnapshot(partial)).toEqual({
      hasStarted: true,
      blocks: [{ kind: 'paragraph', text: 'Hello wor', isComplete: false }],
    })
  })

  it('extracts complete and partial blocks', () => {
    const partial =
      '{"blocks":[{"type":"paragraph","text":"First block."},{"type":"quote","text":"Exact words'
    expect(parseStreamingAnswerSnapshot(partial).blocks).toEqual([
      { kind: 'paragraph', text: 'First block.', isComplete: true },
      { kind: 'quote', text: 'Exact words', isComplete: false },
    ])
  })

  it('extracts list items and a partial trailing item', () => {
    const partial = '{"blocks":[{"type":"list","items":["Alpha","Beta par'
    expect(parseStreamingAnswerSnapshot(partial).blocks).toEqual([
      { kind: 'list', items: ['Alpha'], text: 'Beta par', isComplete: false },
    ])
  })

  it('parses quote attribution while still streaming', () => {
    const partial =
      '{"blocks":[{"type":"quote","text":"Exact words","attribution":"Speaker nam'
    expect(parseStreamingAnswerSnapshot(partial).blocks[0]).toMatchObject({
      kind: 'quote',
      text: 'Exact words',
      attribution: 'Speaker nam',
      isComplete: false,
    })
  })

  it('does not treat block citation fields as a trailing list item while streaming', () => {
    const partial =
      '{"blocks":[{"type":"list","items":["Point one","Point two"],"citations":[{"segment_id":"seg-1","startMs":0,"endMs":'
    expect(parseStreamingAnswerSnapshot(partial).blocks).toEqual([
      { kind: 'list', items: ['Point one', 'Point two'], isComplete: false },
    ])
  })
})
