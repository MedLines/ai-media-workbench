import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'
import path from 'node:path'
import fs from 'node:fs'

const DB_PATH = path.join(process.cwd(), 'data', 'local.db')

const dir = path.dirname(DB_PATH)
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true })
}

export const sqlite = new Database(DB_PATH)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })

export type { schema }

export type {
  SelectMediaProject,
  InsertMediaProject,
  SelectTranscriptSegment,
  InsertTranscriptSegment,
} from './schema'

const MIGRATIONS_PATH = path.join(process.cwd(), 'drizzle')

export function applyMigrations() {
  const journalPath = path.join(MIGRATIONS_PATH, 'meta', '_journal.json')
  if (!fs.existsSync(journalPath)) {
    console.error('No migration journal found at', journalPath)
    process.exit(1)
  }

  const journal: {
    entries: { tag: string }[]
  } = JSON.parse(fs.readFileSync(journalPath, 'utf-8'))

  sqlite.exec(
    `CREATE TABLE IF NOT EXISTS __drizzle_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hash TEXT NOT NULL UNIQUE
    )`,
  )

  const applied = new Set(
    sqlite
      .prepare('SELECT hash FROM __drizzle_migrations')
      .all()
      .map((row) => {
        const typed = row as { hash: string }
        return typed.hash
      }),
  )

  for (const entry of journal.entries) {
    if (applied.has(entry.tag)) continue

    const sqlPath = path.join(
      MIGRATIONS_PATH,
      `${entry.tag}.sql`,
    )
    const sql = fs.readFileSync(sqlPath, 'utf-8')

    sqlite.exec(sql)

    sqlite
      .prepare('INSERT INTO __drizzle_migrations (hash) VALUES (?)')
      .run(entry.tag)

    console.log(`Applied migration: ${entry.tag}`)
  }
}