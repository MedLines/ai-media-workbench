import { describe, expect, it } from 'vitest'
import { findSegmentIdAtMs, type SegmentTimeIndexEntry } from './find-segment-at-ms'

const index: SegmentTimeIndexEntry[] = [
  { startMs: 0, endMs: 1000, id: 'seg-1', i: 0 },
  { startMs: 2000, endMs: 3000, id: 'seg-2', i: 1 },
  { startMs: 4000, endMs: 5000, id: 'seg-3', i: 2 },
]

describe('findSegmentIdAtMs', () => {
  it('returns null for an empty index', () => {
    expect(findSegmentIdAtMs([], 500)).toBeNull()
  })

  it('returns the first segment when ms is before the first start', () => {
    expect(findSegmentIdAtMs(index, -100)).toBe('seg-1')
  })

  it('returns the containing segment when ms is inside a range', () => {
    expect(findSegmentIdAtMs(index, 2500)).toBe('seg-2')
  })

  it('returns the nearest segment when ms is in a gap', () => {
    expect(findSegmentIdAtMs(index, 1500)).toBe('seg-1')
  })

  it('returns the last segment when ms is past the end', () => {
    expect(findSegmentIdAtMs(index, 9000)).toBe('seg-3')
  })
})
