import {
  buildProviderConfigDisplay,
  PROVIDER_DISPLAY_CATEGORIES,
  type ProviderConfigDisplay,
} from '@/lib/server/config/provider-config'

function formatWarningSummary(display: ProviderConfigDisplay): string[] {
  const warnings: string[] = []

  for (const warning of display.warnings) {
    if (warning.includes('OPENAI_API_KEY')) {
      warnings.push('OpenAI is configured but OPENAI_API_KEY is missing — using mock generation for summaries and Q&A.')
    } else if (warning.includes('Unknown TRANSCRIPTION_PROVIDER')) {
      warnings.push(`Invalid TRANSCRIPTION_PROVIDER "${display.transcription.requested}" — using mock transcription.`)
    } else if (warning.includes('Unknown CONTEXT_STRATEGY')) {
      warnings.push(`Invalid CONTEXT_STRATEGY "${display.context.requested}" — using a broad transcript excerpt for Q&A.`)
    } else if (warning.includes('Unknown ANALYSIS_PROVIDER')) {
      warnings.push(`Invalid ANALYSIS_PROVIDER "${display.analysis.requested}" — using mock generation.`)
    } else {
      warnings.push(warning)
    }
  }

  return [...new Set(warnings)]
}

export function ProviderConfigStatus() {
  const display = buildProviderConfigDisplay()
  const warnings = formatWarningSummary(display)
  const { transcription, analysis, context } = PROVIDER_DISPLAY_CATEGORIES

  return (
    <div className="space-y-2 rounded-[8px] border border-border-strong bg-surface-active px-3 py-2.5">
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-text-dim">
        Local configuration
      </p>
      <dl className="space-y-2.5 text-sm">
        <div>
          <dt className="text-text-dim">{transcription}</dt>
          <dd className="font-medium text-text-primary">{display.transcription.detail}</dd>
        </div>
        <div>
          <dt className="text-text-dim">{analysis}</dt>
          <dd className="font-medium text-text-primary">{display.analysis.detail}</dd>
          <dd className="mt-0.5 text-xs leading-relaxed text-text-dim">
            Powers chapter generation, extracted insights, and source-linked Q&amp;A answers.
          </dd>
        </div>
        <div>
          <dt className="text-text-dim">{context}</dt>
          <dd className="font-medium text-text-primary">{display.context.detail}</dd>
          {display.context.description && (
            <dd className="mt-0.5 text-xs leading-relaxed text-text-dim">{display.context.description}</dd>
          )}
        </div>
      </dl>
      {warnings.length > 0 && (
        <p className="text-xs text-amber-400/90">{warnings.join(' ')}</p>
      )}
    </div>
  )
}
