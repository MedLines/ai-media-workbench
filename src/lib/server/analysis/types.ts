export interface AnalysisInput {
  systemPrompt: string
  userPrompt: string
  temperature?: number
  maxTokens?: number
  responseMode?: 'text' | 'json'
}

export interface AnalysisSuccess {
  success: true
  text: string
}

export interface AnalysisProviderErrorDetails {
  finishReason?: string
  hasReasoningContent?: boolean
  emptyContent?: boolean
}

export interface AnalysisError {
  success: false
  error: string
  details?: AnalysisProviderErrorDetails
}

export type AnalysisOutcome = AnalysisSuccess | AnalysisError

export interface AnalysisProvider {
  generate(input: AnalysisInput): Promise<AnalysisOutcome>
}