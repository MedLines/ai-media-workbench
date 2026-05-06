import fs from 'node:fs'
import path from 'node:path'
import { sqlite } from './index'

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

    const sqlPath = path.join(MIGRATIONS_PATH, `${entry.tag}.sql`)
    const sql = fs.readFileSync(sqlPath, 'utf-8')

    sqlite.exec(sql)

    sqlite
      .prepare('INSERT INTO __drizzle_migrations (hash) VALUES (?)')
      .run(entry.tag)

    console.log(`Applied migration: ${entry.tag}`)
  }
}