'use server'

import { revalidatePath } from 'next/cache'
import { updateExtractedItemReviewStatus } from '@/db/queries/media-projects'
import type { ReviewStatus } from '@/lib/workbench/types'

const validStatuses: Set<string> = new Set(['pending', 'useful', 'hidden'])

export async function setExtractedItemReviewStatus(
  itemId: string,
  reviewStatus: ReviewStatus,
) {
  if (!validStatuses.has(reviewStatus)) {
    throw new Error(`Invalid review status: ${reviewStatus}`)
  }

  await updateExtractedItemReviewStatus(itemId, reviewStatus)
  revalidatePath('/demo')
}