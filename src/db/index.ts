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
  SelectExtractedItem,
  InsertExtractedItem,
  SelectQaMessage,
  InsertQaMessage,
  SelectChapter,
  InsertChapter,
  SelectContentGenerationJob,
  InsertContentGenerationJob,
} from './schema'
