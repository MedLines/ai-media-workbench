// SPIKE / THROWAWAY — plan 009 durable job queue spike. Do not import from production code.

import type Database from 'better-sqlite3'

export const DEFAULT_LEASE_MS = 3_000

export function tryClaimJob(
  db: Database.Database,
  claimerId: string,
  leaseMs: number = DEFAULT_LEASE_MS,
  now: number = Date.now(),
): string | null {
  const claim = db.transaction(() => {
    const row = db
      .prepare(
        `SELECT id FROM spike_jobs
         WHERE status IN ('pending', 'running')
           AND (claimed_by IS NULL OR lease_until < ?)
         ORDER BY created_at ASC
         LIMIT 1`,
      )
      .get(now) as { id: string } | undefined

    if (!row) return null

    const result = db
      .prepare(
        `UPDATE spike_jobs
         SET status = 'running',
             claimed_by = ?,
             lease_until = ?,
             attempt_count = attempt_count + 1,
             updated_at = ?
         WHERE id = ?
           AND (claimed_by IS NULL OR lease_until < ?)`,
      )
      .run(claimerId, now + leaseMs, now, row.id, now)

    return result.changes === 1 ? row.id : null
  })

  return claim()
}

export function completeJob(db: Database.Database, jobId: string, now: number = Date.now()): boolean {
  const result = db
    .prepare(
      `UPDATE spike_jobs
       SET status = 'completed', updated_at = ?, lease_until = NULL
       WHERE id = ? AND status = 'running'`,
    )
    .run(now, jobId)
  return result.changes === 1
}

export function insertPendingJobs(db: Database.Database, count: number, prefix: string): string[] {
  const now = Date.now()
  const insert = db.prepare(
    `INSERT INTO spike_jobs (id, status, created_at, updated_at)
     VALUES (?, 'pending', ?, ?)`,
  )
  const ids: string[] = []
  for (let i = 0; i < count; i += 1) {
    const id = `${prefix}-${i}`
    insert.run(id, now, now)
    ids.push(id)
  }
  return ids
}

export function countByStatus(db: Database.Database): Record<string, number> {
  const rows = db
    .prepare('SELECT status, COUNT(*) AS count FROM spike_jobs GROUP BY status')
    .all() as Array<{ status: string; count: number }>
  return Object.fromEntries(rows.map((row) => [row.status, row.count]))
}
