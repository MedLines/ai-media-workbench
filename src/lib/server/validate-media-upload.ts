export const MAX_UPLOAD_SIZE_MB = 500
export const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024

export interface ValidateMediaUploadInput {
  title: string | null | undefined
  description: string | null | undefined
  fileName: string | null | undefined
  fileSize: number | undefined
}

export interface ValidationError {
  field: string
  message: string
}

export function validateMediaUploadInput(
  input: ValidateMediaUploadInput,
): ValidationError[] {
  const errors: ValidationError[] = []

  const trimmedTitle = input.title?.trim() ?? ''
  if (!trimmedTitle) {
    errors.push({ field: 'title', message: 'Title is required.' })
  }

  if (!input.fileName) {
    errors.push({ field: 'media', message: 'Media file is required.' })
  } else if (input.fileSize === 0) {
    errors.push({ field: 'media', message: 'Media file must not be empty.' })
  } else if (input.fileSize !== undefined && input.fileSize > MAX_UPLOAD_SIZE_BYTES) {
    errors.push({
      field: 'media',
      message: `File is too large. Maximum size is ${MAX_UPLOAD_SIZE_MB} MB.`,
    })
  }

  return errors
}