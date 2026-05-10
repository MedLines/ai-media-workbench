export interface AnalysisInput {
  systemPrompt: string
  userPrompt: string
  temperature?: number
  maxTokens?: number
}

export interface AnalysisSuccess {
  success: true
  text: string
}

export interface AnalysisError {
  success: false
  error: string
}

export type AnalysisOutcome = AnalysisSuccess | AnalysisError

export interface AnalysisProvider {
  generate(input: AnalysisInput): Promise<AnalysisOutcome>
}