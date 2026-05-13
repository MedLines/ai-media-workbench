import { db } from '@/db/index'
import { qaMessages } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { sql } from 'drizzle-orm'

export interface ClearQaHistoryResult {
  success: true
  deletedCount: number
}

export async function clearProjectQaHistory(
  projectId: string,
): Promise<ClearQaHistoryResult> {
  const result = db
    .delete(qaMessages)
    .where(eq(qaMessages.projectId, projectId))
    .run()

  const deletedCount = result.changes

  return { success: true, deletedCount }
}

export async function countProjectQaMessages(projectId: string): Promise<number> {
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(qaMessages)
    .where(eq(qaMessages.projectId, projectId))
    .get()

  return row?.count ?? 0
}