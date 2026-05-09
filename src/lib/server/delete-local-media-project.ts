import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { deleteProjectMediaDirectory } from './local-media-storage'

export interface DeleteLocalMediaProjectResult {
  success: true
}

export interface DeleteLocalMediaProjectError {
  success: false
  error: string
}

export type DeleteResult = DeleteLocalMediaProjectResult | DeleteLocalMediaProjectError

export async function deleteLocalMediaProject(projectId: string): Promise<DeleteResult> {
  const project = await getMediaProjectById(projectId)
  if (!project) {
    return { success: false, error: 'Project not found.' }
  }

  try {
    await deleteMediaProject(projectId)
  } catch (err) {
    return {
      success: false,
      error: `Failed to delete project data: ${err instanceof Error ? err.message : String(err)}`,
    }
  }

  try {
    deleteProjectMediaDirectory(projectId)
  } catch {
    // Media directory may not exist (e.g., demo projects); safe to ignore
  }

  return { success: true }
}