import { describe, expect, it } from 'vitest'
import { isJobRecordStale, STALE_JOB_THRESHOLD_MS } from './job-staleness'

describe('isJobRecordStale', () => {
  const now = new Date('2026-06-11T12:00:00.000Z')

  it('returns false when updatedAt is within the threshold', () => {
    const updatedAt = new Date(now.getTime() - STALE_JOB_THRESHOLD_MS + 1)
    expect(isJobRecordStale(updatedAt, now)).toBe(false)
  })

  it('returns true when updatedAt exceeds the threshold', () => {
    const updatedAt = new Date(now.getTime() - STALE_JOB_THRESHOLD_MS - 1)
    expect(isJobRecordStale(updatedAt, now)).toBe(true)
  })
})
