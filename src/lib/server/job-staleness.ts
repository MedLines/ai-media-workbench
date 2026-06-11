// Pipeline stage transitions can be minutes apart (e.g. long transcription); 15 min is a conservative reclaim threshold.
export const STALE_JOB_THRESHOLD_MS = 15 * 60 * 1000

export function isJobRecordStale(updatedAt: Date, now: Date = new Date()): boolean {
  return now.getTime() - updatedAt.getTime() > STALE_JOB_THRESHOLD_MS
}
