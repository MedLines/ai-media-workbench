import { db, sqlite } from '@/db/index'
import { chapters } from '@/db/schema'
import { eq } from 'drizzle-orm'
import crypto from 'node:crypto'

export interface ReplaceChapterInput {
  id?: string
  title: string
  summary: string
  startMs: number
  endMs: number
}

export interface ReplaceProjectChaptersResult {
  success: true
  insertedCount: number
}

export async function replaceProjectChapters(
  projectId: string,
  chapterInputs: ReplaceChapterInput[],
): Promise<ReplaceProjectChaptersResult> {
  for (let i = 0; i < chapterInputs.length; i++) {
    const ch = chapterInputs[i]
    if (!ch.title || typeof ch.title !== 'string') {
      throw new Error(`Chapter at index ${i}: title must be a non-empty string`)
    }
    if (!ch.summary || typeof ch.summary !== 'string') {
      throw new Error(`Chapter at index ${i}: summary must be a non-empty string`)
    }
    if (typeof ch.startMs !== 'number') {
      throw new Error(`Chapter at index ${i}: startMs must be a number`)
    }
    if (typeof ch.endMs !== 'number') {
      throw new Error(`Chapter at index ${i}: endMs must be a number`)
    }
    if (ch.endMs <= ch.startMs) {
      throw new Error(`Chapter at index ${i}: endMs (${ch.endMs}) must be greater than startMs (${ch.startMs})`)
    }
  }

  if (chapterInputs.length === 0) {
    db.delete(chapters).where(eq(chapters.projectId, projectId)).run()
    return { success: true, insertedCount: 0 }
  }

  const rows = chapterInputs.map((ch, index) => ({
    id: ch.id ?? `ch-${crypto.randomUUID()}`,
    projectId,
    title: ch.title,
    summary: ch.summary,
    startMs: ch.startMs,
    endMs: ch.endMs,
    position: index,
  }))

  const deleteAndInsert = sqlite.transaction(() => {
    db.delete(chapters).where(eq(chapters.projectId, projectId)).run()
    db.insert(chapters).values(rows).run()
  })

  deleteAndInsert()

  return { success: true, insertedCount: rows.length }
}