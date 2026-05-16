import { getProjectStatus } from '@/db/queries/get-project-status'
import type { ProjectStatus } from '@/db/queries/get-project-status'
import type { ContentGenerationStatus } from '@/db/queries/content-generation-jobs'
import { getContentGenerationStatus } from '@/db/queries/content-generation-jobs'

export type ProjectStatusResponse = ProjectStatus & {
  contentGeneration: ContentGenerationStatus
}

export async function getProjectStatusResponse(projectId: string): Promise<ProjectStatusResponse | null> {
  const status = await getProjectStatus(projectId)
  if (!status) return null

  const contentGeneration = await getContentGenerationStatus(projectId)

  return {
    ...status,
    contentGeneration,
  }
}
