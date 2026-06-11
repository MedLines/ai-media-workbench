'use server'

import { createLocalMediaProject } from '@/lib/server/create-local-media-project'
import { deleteLocalMediaProject } from '@/lib/server/delete-local-media-project'
import { validateMediaUploadInput } from '@/lib/server/validate-media-upload'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export interface ActionError {
  success: false
  error: string
}

export type CreateLocalMediaProjectActionResult = ActionError

export async function createLocalMediaProjectAction(
  formData: FormData,
): Promise<CreateLocalMediaProjectActionResult> {
  const file = formData.get('media') as File | null

  const validationErrors = validateMediaUploadInput({
    title: formData.get('title') as string | null,
    description: formData.get('description') as string | null,
    fileName: file?.name,
    fileSize: file?.size,
  })

  if (validationErrors.length > 0) {
    return { success: false, error: validationErrors[0].message }
  }

  let buffer: Buffer
  try {
    const arrayBuffer = await file!.arrayBuffer()
    buffer = Buffer.from(arrayBuffer)
  } catch {
    return { success: false, error: 'Failed to read file data.' }
  }

  let projectId: string
  try {
    const result = await createLocalMediaProject({
      title: (formData.get('title') as string).trim(),
      description: (formData.get('description') as string | null)?.trim() || undefined,
      originalFileName: file!.name,
      fileData: buffer,
    })
    projectId = result.projectId
  } catch {
    return { success: false, error: 'Failed to create project. Please try again.' }
  }

  revalidatePath('/projects')
  redirect(`/projects/${projectId}`)
}

export type DeleteProjectsActionResult =
  | { success: true; deletedCount: number }
  | { success: false; error: string }

export async function deleteProjectsAction(
  projectIds: string[],
): Promise<DeleteProjectsActionResult> {
  const failures: { id: string; error: string }[] = []

  for (const id of projectIds) {
    const result = await deleteLocalMediaProject(id)
    if (!result.success) {
      failures.push({ id, error: result.error })
    }
  }

  revalidatePath('/projects')

  if (failures.length > 0) {
    return {
      success: false,
      error: `Failed to delete ${failures.length} of ${projectIds.length} projects`,
    }
  }

  return { success: true, deletedCount: projectIds.length }
}
