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
  }

  return errors
}