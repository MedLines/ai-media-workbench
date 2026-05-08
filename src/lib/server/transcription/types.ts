export interface TranscriptionInput {
  projectId: string
  mediaPath: string
}

export interface TranscriptionSegment {
  id?: string
  speaker?: string
  text: string
  startMs: number
  endMs: number
}

export interface TranscriptionResult {
  success: true
  segments: TranscriptionSegment[]
}

export interface TranscriptionError {
  success: false
  error: string
}

export type TranscriptionOutcome = TranscriptionResult | TranscriptionError

export interface TranscriptionProvider {
  transcribe(input: TranscriptionInput): Promise<TranscriptionOutcome>
}