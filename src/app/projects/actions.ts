'use server'

import { createLocalMediaProject } from '@/lib/server/create-local-media-project'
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

export async function deleteProjectsAction(projectIds: string[]) {
  const { deleteMediaProject } = await import('@/db/queries/media-projects')
  
  for (const id of projectIds) {
    await deleteMediaProject(id)
  }

  revalidatePath('/projects')
}
