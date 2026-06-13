export type AnalysisProviderName = 'mock' | 'llama-cpp' | 'openai'
export type TranscriptionProviderName = 'mock' | 'local-whisper' | 'faster-whisper'
export type ContextStrategyName = 'full' | 'keyword'

export interface ResolvedProviderConfig<T extends string> {
  requested: string
  resolved: T
  warnings: string[]
}

export interface ProviderConfigStatus {
  transcription: ResolvedProviderConfig<TranscriptionProviderName>
  analysis: ResolvedProviderConfig<AnalysisProviderName>
  context: ResolvedProviderConfig<ContextStrategyName>
}

type EnvSource = Record<string, string | undefined>

const VALID_ANALYSIS: AnalysisProviderName[] = ['mock', 'llama-cpp', 'openai']
const VALID_TRANSCRIPTION: TranscriptionProviderName[] = ['mock', 'local-whisper', 'faster-whisper']
const VALID_CONTEXT: ContextStrategyName[] = ['full', 'keyword']

function resolveContextStrategyValue(requested: string): {
  resolved: ContextStrategyName
  warnings: string[]
} {
  const warnings: string[] = []

  if (!VALID_CONTEXT.includes(requested as ContextStrategyName)) {
    warnings.push(
      `Unknown CONTEXT_STRATEGY "${requested}". Valid values: ${VALID_CONTEXT.join(', ')}. Falling back to "full".`,
    )
    return { resolved: 'full', warnings }
  }

  return { resolved: requested as ContextStrategyName, warnings }
}

export function resolveTranscriptionProvider(
  env: EnvSource = process.env,
): ResolvedProviderConfig<TranscriptionProviderName> {
  const requested = env.TRANSCRIPTION_PROVIDER ?? 'mock'
  const warnings: string[] = []

  if (!VALID_TRANSCRIPTION.includes(requested as TranscriptionProviderName)) {
    warnings.push(
      `Unknown TRANSCRIPTION_PROVIDER "${requested}". Valid values: ${VALID_TRANSCRIPTION.join(', ')}. Falling back to "mock".`,
    )
    return { requested, resolved: 'mock', warnings }
  }

  return { requested, resolved: requested as TranscriptionProviderName, warnings }
}

export function resolveAnalysisProvider(
  env: EnvSource = process.env,
): ResolvedProviderConfig<AnalysisProviderName> {
  const requested = env.ANALYSIS_PROVIDER ?? 'mock'
  const warnings: string[] = []

  if (!VALID_ANALYSIS.includes(requested as AnalysisProviderName)) {
    warnings.push(
      `Unknown ANALYSIS_PROVIDER "${requested}". Valid values: ${VALID_ANALYSIS.join(', ')}. Falling back to "mock".`,
    )
    return { requested, resolved: 'mock', warnings }
  }

  if (requested === 'openai' && !env.OPENAI_API_KEY) {
    warnings.push('ANALYSIS_PROVIDER=openai but OPENAI_API_KEY is not set. Falling back to "mock".')
    return { requested, resolved: 'mock', warnings }
  }

  return { requested, resolved: requested as AnalysisProviderName, warnings }
}

export function resolveContextStrategy(
  env: EnvSource = process.env,
): ResolvedProviderConfig<ContextStrategyName> {
  const requested = env.CONTEXT_STRATEGY ?? 'full'
  const { resolved, warnings } = resolveContextStrategyValue(requested)
  return { requested, resolved, warnings }
}

export function resolveContextStrategyFromValue(
  requested: string,
): ResolvedProviderConfig<ContextStrategyName> {
  const { resolved, warnings } = resolveContextStrategyValue(requested)
  return { requested, resolved, warnings }
}

export function getProviderConfigStatus(env: EnvSource = process.env): ProviderConfigStatus {
  return {
    transcription: resolveTranscriptionProvider(env),
    analysis: resolveAnalysisProvider(env),
    context: resolveContextStrategy(env),
  }
}

export function formatTranscriptionProviderLabel(name: TranscriptionProviderName): string {
  switch (name) {
    case 'local-whisper':
      return 'Local Whisper'
    case 'faster-whisper':
      return 'Faster Whisper'
    case 'mock':
    default:
      return 'Mock'
  }
}

export function formatAnalysisProviderLabel(name: AnalysisProviderName): string {
  switch (name) {
    case 'llama-cpp':
      return 'llama.cpp'
    case 'openai':
      return 'OpenAI'
    case 'mock':
    default:
      return 'Mock'
  }
}

export function formatContextStrategyLabel(name: ContextStrategyName): string {
  switch (name) {
    case 'keyword':
      return 'Keyword search'
    case 'full':
    default:
      return 'Full transcript'
  }
}

export function formatContextStrategyDescription(name: ContextStrategyName): string {
  switch (name) {
    case 'keyword':
      return 'When you ask a question, the app finds matching transcript segments with full-text search, then sends those to the LLM.'
    case 'full':
    default:
      return 'When you ask a question, the app sends a large excerpt from the transcript (up to 120 segments) to the LLM.'
  }
}

export function formatTranscriptionProviderDetail(
  name: TranscriptionProviderName,
  env: EnvSource = process.env,
): string {
  switch (name) {
    case 'local-whisper': {
      const model = env.WHISPER_MODEL?.trim() || 'base'
      return `Whisper CLI · ${model}`
    }
    case 'faster-whisper': {
      const model = env.FASTER_WHISPER_MODEL?.trim() || 'small'
      return `faster-whisper · ${model}`
    }
    case 'mock':
    default:
      return 'Mock (demo transcript)'
  }
}

export function formatAnalysisProviderDetail(
  name: AnalysisProviderName,
  env: EnvSource = process.env,
): string {
  switch (name) {
    case 'llama-cpp': {
      const model = env.LLAMA_CPP_MODEL?.trim()
      return model ? `llama.cpp · ${model}` : 'llama.cpp · first available model'
    }
    case 'openai': {
      const model = env.OPENAI_MODEL?.trim() || 'gpt-4o-mini'
      return `OpenAI · ${model}`
    }
    case 'mock':
    default:
      return 'Mock (no LLM)'
  }
}

export function formatContextStrategyDetail(name: ContextStrategyName): string {
  switch (name) {
    case 'keyword':
      return 'Relevant segments via keyword search'
    case 'full':
    default:
      return 'Broad excerpt (up to 120 segments)'
  }
}

export const PROVIDER_DISPLAY_CATEGORIES = {
  transcription: 'Transcription',
  analysis: 'Summaries & Q&A',
  context: 'Q&A context',
} as const

export interface ProviderConfigDisplayItem {
  label: string
  detail: string
  description?: string
  requested: string
  resolved: string
}

export interface ProviderConfigDisplay {
  transcription: ProviderConfigDisplayItem
  analysis: ProviderConfigDisplayItem
  context: ProviderConfigDisplayItem
  warnings: string[]
}

export function buildProviderConfigDisplay(env: EnvSource = process.env): ProviderConfigDisplay {
  const status = getProviderConfigStatus(env)

  return {
    transcription: {
      label: formatTranscriptionProviderLabel(status.transcription.resolved),
      detail: formatTranscriptionProviderDetail(status.transcription.resolved, env),
      requested: status.transcription.requested,
      resolved: status.transcription.resolved,
    },
    analysis: {
      label: formatAnalysisProviderLabel(status.analysis.resolved),
      detail: formatAnalysisProviderDetail(status.analysis.resolved, env),
      requested: status.analysis.requested,
      resolved: status.analysis.resolved,
    },
    context: {
      label: formatContextStrategyLabel(status.context.resolved),
      detail: formatContextStrategyDetail(status.context.resolved),
      description: formatContextStrategyDescription(status.context.resolved),
      requested: status.context.requested,
      resolved: status.context.resolved,
    },
    warnings: [
      ...status.transcription.warnings,
      ...status.analysis.warnings,
      ...status.context.warnings,
    ],
  }
}
