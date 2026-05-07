'use server'

import { createLocalMediaProject } from '@/lib/server/create-local-media-project'
import { validateMediaUploadInput } from '@/lib/server/validate-media-upload'

export interface ActionSuccess {
  success: true
  projectId: string
  mediaPath: string
}

export interface ActionError {
  success: false
  error: string
}

export type CreateLocalMediaProjectActionResult = ActionSuccess | ActionError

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

  try {
    const result = await createLocalMediaProject({
      title: (formData.get('title') as string).trim(),
      description: (formData.get('description') as string | null)?.trim() || undefined,
      originalFileName: file!.name,
      fileData: buffer,
    })
    return { success: true, projectId: result.projectId, mediaPath: result.mediaPath }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create project.'
    return { success: false, error: message }
  }
}