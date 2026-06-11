import { db, sqlite } from '@/db/index'
import { mediaProjects, transcriptSegments, extractedItems, qaMessages, chapters } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { deleteProjectFts } from './fts-sync'

export async function deleteMediaProject(projectId: string): Promise<void> {
  const deleteAll = sqlite.transaction(() => {
    deleteProjectFts(projectId)
    db.delete(transcriptSegments).where(eq(transcriptSegments.projectId, projectId)).run()
    db.delete(extractedItems).where(eq(extractedItems.projectId, projectId)).run()
    db.delete(qaMessages).where(eq(qaMessages.projectId, projectId)).run()
    db.delete(chapters).where(eq(chapters.projectId, projectId)).run()
    db.delete(mediaProjects).where(eq(mediaProjects.id, projectId)).run()
  })

  deleteAll()
}