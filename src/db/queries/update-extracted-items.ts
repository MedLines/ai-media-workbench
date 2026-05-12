import { db, sqlite } from '@/db/index'
import { extractedItems } from '@/db/schema'
import { eq } from 'drizzle-orm'
import crypto from 'node:crypto'
import type { ExtractedItemType, ReviewStatus, SourceCitation } from '@/lib/workbench/types'

export interface ReplaceExtractedItemInput {
  id?: string
  type: ExtractedItemType
  title: string
  content: string
  timestamp: number
  citations: SourceCitation
  reviewStatus?: ReviewStatus
}

export interface ReplaceProjectExtractedItemsResult {
  success: true
  insertedCount: number
}

export async function replaceProjectExtractedItems(
  projectId: string,
  items: ReplaceExtractedItemInput[],
): Promise<ReplaceProjectExtractedItemsResult> {
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    if (!item.title || typeof item.title !== 'string') {
      throw new Error(`Item at index ${i}: title must be a non-empty string`)
    }
    if (!item.content || typeof item.content !== 'string') {
      throw new Error(`Item at index ${i}: content must be a non-empty string`)
    }
    if (!['quote', 'insight', 'key_moment'].includes(item.type)) {
      throw new Error(`Item at index ${i}: type must be "quote", "insight", or "key_moment"`)
    }
    if (typeof item.timestamp !== 'number') {
      throw new Error(`Item at index ${i}: timestamp must be a number`)
    }
    if (!item.citations || !Array.isArray(item.citations.ranges)) {
      throw new Error(`Item at index ${i}: citations must have a ranges array`)
    }
  }

  if (items.length === 0) {
    db.delete(extractedItems).where(eq(extractedItems.projectId, projectId)).run()
    return { success: true, insertedCount: 0 }
  }

  const rows = items.map((item, index) => ({
    id: item.id ?? `item-${crypto.randomUUID()}`,
    projectId,
    type: item.type,
    title: item.title,
    content: item.content,
    timestamp: item.timestamp,
    citationsJson: JSON.stringify(item.citations),
    reviewStatus: (item.reviewStatus ?? 'pending') as ReviewStatus,
    position: index,
  }))

  const deleteAndInsert = sqlite.transaction(() => {
    db.delete(extractedItems).where(eq(extractedItems.projectId, projectId)).run()
    db.insert(extractedItems).values(rows).run()
  })

  deleteAndInsert()

  return { success: true, insertedCount: rows.length }
}