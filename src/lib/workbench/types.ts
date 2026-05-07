export type RuntimeMode = 'demo' | 'local'

export type JobStatus =
  | 'idle'
  | 'uploading'
  | 'converting'
  | 'transcribing'
  | 'indexing'
  | 'completed'
  | 'error'

export type JobState =
  | { status: 'idle' }
  | { status: 'uploading'; progress: number }
  | { status: 'converting'; progress: number }
  | { status: 'transcribing'; progress: number }
  | { status: 'indexing'; progress: number }
  | { status: 'completed'; progress: 100 }
  | { status: 'error'; error: string; progress: number }

export interface TranscriptSegment {
  id: string
  startMs: number
  endMs: number
  text: string
  speaker?: string
}

export interface SourceRange {
  segmentId: string
  startMs: number
  endMs: number
  text?: string
}

export interface SourceCitation {
  ranges: SourceRange[]
}

export interface ClipExportRequest {
  projectId: string
  ranges: SourceRange[]
  format: 'mp3' | 'mp4' | 'wav'
}

export interface ClipExportResult {
  success: boolean
  url?: string
  error?: string
}

export interface AnswerBlock {
  text: string
  citations: SourceCitation
}

export interface UserQaMessage {
  id: string
  role: 'user'
  content: string
  timestamp: number
}

export type AssistantQaContent = string | AnswerBlock

export interface AssistantQaMessage {
  id: string
  role: 'assistant'
  content: AssistantQaContent
  timestamp: number
}

export type QaMessage = UserQaMessage | AssistantQaMessage

export type ReviewStatus = 'pending' | 'useful' | 'hidden'

export type ExtractedItemType = 'quote' | 'chapter' | 'insight'

export interface ExtractedItem {
  id: string
  type: ExtractedItemType
  title: string
  content: string
  citations: SourceCitation
  timestamp: number
  reviewStatus: ReviewStatus
}

export interface Chapter {
  id: string
  title: string
  startMs: number
  endMs: number
  summary: string
}

export interface MediaProject {
  id: string
  title: string
  description: string
  durationMs: number
  audioUrl?: string
  videoUrl?: string
  thumbnailUrl?: string
  transcript: TranscriptSegment[]
  jobState: JobState
  qaMessages: QaMessage[]
  extractedItems: ExtractedItem[]
  chapters: Chapter[]
}
