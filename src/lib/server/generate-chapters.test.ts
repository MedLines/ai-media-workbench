import { describe, expect, it } from 'vitest'
import { parseChaptersModelOutput } from './generate-chapters'

const transcript = Array.from({ length: 10 }, (_, i) => ({
  id: `seg-${i + 1}`,
  startMs: i * 60000,
  endMs: (i + 1) * 60000,
  text: `Segment ${i + 1} content about topic ${i + 1}.`,
}))

describe('parseChaptersModelOutput', () => {
  it('returns unknown_format when output has no JSON', () => {
    const result = parseChaptersModelOutput('No JSON here, just prose.', transcript)
    expect(result.retryReason).toBe('unknown_format')
    expect(result.error).toBeDefined()
    expect(result.chapters).toHaveLength(0)
  })

  it('returns malformed_json for invalid JSON', () => {
    const result = parseChaptersModelOutput('{"chapters": [1,2,]}', transcript)
    expect(result.retryReason).toBe('malformed_json')
    expect(result.error).toBeDefined()
    expect(result.chapters).toHaveLength(0)
  })

  it('returns single_object for a lone chapter object', () => {
    const result = parseChaptersModelOutput(
      '{"title":"Intro","summary":"Opening","startMs":0,"endMs":60000}',
      transcript,
    )
    expect(result.retryReason).toBe('single_object')
    expect(result.error).toBeDefined()
    expect(result.chapters).toHaveLength(0)
  })

  it('returns wrong_count for an empty chapters array', () => {
    const result = parseChaptersModelOutput('{"chapters": []}', transcript)
    expect(result.retryReason).toBe('wrong_count')
    expect(result.error).toBeDefined()
    expect(result.chapters).toHaveLength(0)
  })

  it('parses a valid chapters payload', () => {
    const payload = JSON.stringify({
      chapters: [
        { title: 'Introduction', summary: 'The conversation opens.', startMs: 0, endMs: 200000 },
        { title: 'Main discussion', summary: 'Core topics are explored.', startMs: 200000, endMs: 400000 },
        { title: 'Conclusion', summary: 'Final thoughts and wrap-up.', startMs: 400000, endMs: 600000 },
      ],
    })
    const result = parseChaptersModelOutput(payload, transcript)
    expect(result.error).toBeUndefined()
    expect(result.retryReason).toBeUndefined()
    expect(result.chapters.length).toBeGreaterThan(0)
  })
})
