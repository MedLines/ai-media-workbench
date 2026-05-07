import crypto from 'node:crypto'
import { createMediaProject } from '@/db/queries/update-media-project'
import { saveProjectSourceMedia, deleteProjectMediaDirectory } from './local-media-storage'
import type { JobState } from '@/lib/workbench/types'

export interface CreateLocalMediaProjectInput {
  title: string
  description?: string
  originalFileName: string
  fileData: Buffer | Uint8Array
  durationMs?: number
}

export interface CreateLocalMediaProjectResult {
  projectId: string
  mediaPath: string
}

export async function createLocalMediaProject(
  input: CreateLocalMediaProjectInput,
): Promise<CreateLocalMediaProjectResult> {
  const projectId = `proj-${crypto.randomUUID()}`
  const jobState: JobState = { status: 'idle', progress: 0 }

  let mediaPath: string
  try {
    mediaPath = saveProjectSourceMedia({
      projectId,
      fileName: input.originalFileName,
      data: input.fileData,
    })
  } catch (err) {
    throw new Error(`Failed to save source media: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    await createMediaProject({
      id: projectId,
      title: input.title,
      description: input.description,
      mediaPath,
      durationMs: input.durationMs ?? 0,
      runtimeMode: 'local',
      jobState,
    })
  } catch (err) {
    deleteProjectMediaDirectory(projectId)
    throw new Error(`Failed to create project row: ${err instanceof Error ? err.message : String(err)}`)
  }

  return { projectId, mediaPath }
}