export interface SegmentTimeIndexEntry {
  startMs: number
  endMs: number
  id: string
  i: number
}

export function findSegmentIdAtMs(
  index: ReadonlyArray<Pick<SegmentTimeIndexEntry, 'startMs' | 'endMs' | 'id'>>,
  ms: number,
): string | null {
  if (index.length === 0) return null

  let lo = 0
  let hi = index.length - 1
  let best = 0

  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (index[mid].startMs <= ms) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  return index[best].id
}
