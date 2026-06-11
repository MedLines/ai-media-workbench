// SPIKE / THROWAWAY — plan 009 durable job queue spike. Do not import from production code.

import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

const SPIKE_DB_PATH = path.join(process.cwd(), 'data', 'spike-job-queue.db')

export function openSpikeDb(): Database.Database {
  const dir = path.dirname(SPIKE_DB_PATH)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }

  const db = new Database(SPIKE_DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.pragma('foreign_keys = ON')
  return db
}

export function resetSpikeSchema(db: Database.Database): void {
  db.exec(`
    DROP TABLE IF EXISTS spike_jobs;
    CREATE TABLE spike_jobs (
      id TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      claimed_by TEXT,
      lease_until INTEGER,
      attempt_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS spike_jobs_claimable_idx
      ON spike_jobs(status, lease_until, created_at);
  `)
}

export function getSpikeDbPath(): string {
  return SPIKE_DB_PATH
}
