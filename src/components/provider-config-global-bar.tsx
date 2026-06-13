import {
  buildProviderConfigDisplay,
  PROVIDER_DISPLAY_CATEGORIES,
  type ProviderConfigDisplay,
} from '@/lib/server/config/provider-config'
import { ProviderConfigToggle } from '@/components/provider-config-toggle'

function formatWarnings(display: ProviderConfigDisplay): string | null {
  for (const warning of display.warnings) {
    if (warning.includes('OPENAI_API_KEY')) {
      return 'OpenAI is configured but OPENAI_API_KEY is missing — summaries and Q&A will use mock generation.'
    }
    if (warning.includes('Unknown TRANSCRIPTION_PROVIDER')) {
      return `Invalid TRANSCRIPTION_PROVIDER "${display.transcription.requested}" — using mock transcription.`
    }
    if (warning.includes('Unknown ANALYSIS_PROVIDER')) {
      return `Invalid ANALYSIS_PROVIDER "${display.analysis.requested}" — using mock generation.`
    }
    if (warning.includes('Unknown CONTEXT_STRATEGY')) {
      return `Invalid CONTEXT_STRATEGY "${display.context.requested}" — using a broad transcript excerpt for Q&A.`
    }
  }

  return null
}

export function ProviderConfigGlobalBar() {
  const display = buildProviderConfigDisplay()
  const warning = formatWarnings(display)
  const { transcription, analysis, context } = PROVIDER_DISPLAY_CATEGORIES

  const pills = [
    { label: transcription, detail: display.transcription.detail },
    { label: analysis, detail: display.analysis.detail },
    { label: context, detail: display.context.detail },
  ]

  return <ProviderConfigToggle pills={pills} warning={warning} />
}
