import { db } from '@/db/index'
import { extractedItems } from '@/db/schema'
import { eq } from 'drizzle-orm'
import type { ReviewStatus } from '@/lib/workbench/types'

export async function updateExtractedItemReviewStatus(
  itemId: string,
  reviewStatus: ReviewStatus,
) {
  await db
    .update(extractedItems)
    .set({ reviewStatus })
    .where(eq(extractedItems.id, itemId))
}