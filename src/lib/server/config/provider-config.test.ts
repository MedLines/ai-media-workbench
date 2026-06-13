import { describe, expect, it } from 'vitest'
import {
  getProviderConfigStatus,
  resolveAnalysisProvider,
  resolveContextStrategy,
  resolveTranscriptionProvider,
} from './provider-config'

describe('resolveTranscriptionProvider', () => {
  it('defaults to mock with no warnings when env is empty', () => {
    const status = resolveTranscriptionProvider({})
    expect(status.resolved).toBe('mock')
    expect(status.warnings).toEqual([])
  })

  it('falls back to mock with a warning for unknown values', () => {
    const status = resolveTranscriptionProvider({ TRANSCRIPTION_PROVIDER: 'unknown' })
    expect(status.resolved).toBe('mock')
    expect(status.warnings[0]).toContain('Unknown TRANSCRIPTION_PROVIDER')
    expect(status.warnings[0]).toContain('local-whisper')
    expect(status.warnings[0]).toContain('faster-whisper')
  })
})

describe('resolveAnalysisProvider', () => {
  it('defaults to mock with no warnings when env is empty', () => {
    const status = resolveAnalysisProvider({})
    expect(status.resolved).toBe('mock')
    expect(status.warnings).toEqual([])
  })

  it('falls back to mock with a warning for unknown values', () => {
    const status = resolveAnalysisProvider({ ANALYSIS_PROVIDER: 'unknown' })
    expect(status.resolved).toBe('mock')
    expect(status.warnings[0]).toContain('Unknown ANALYSIS_PROVIDER')
    expect(status.warnings[0]).toContain('llama-cpp')
    expect(status.warnings[0]).toContain('openai')
  })

  it('falls back to mock when openai is requested without an API key', () => {
    const status = resolveAnalysisProvider({ ANALYSIS_PROVIDER: 'openai' })
    expect(status.resolved).toBe('mock')
    expect(status.warnings[0]).toContain('OPENAI_API_KEY')
  })

  it('resolves to openai when the API key is set', () => {
    const status = resolveAnalysisProvider({
      ANALYSIS_PROVIDER: 'openai',
      OPENAI_API_KEY: 'test-key',
    })
    expect(status.resolved).toBe('openai')
    expect(status.warnings).toEqual([])
  })
})

describe('resolveContextStrategy', () => {
  it('defaults to full with no warnings when env is empty', () => {
    const status = resolveContextStrategy({})
    expect(status.resolved).toBe('full')
    expect(status.warnings).toEqual([])
  })

  it('resolves keyword when requested', () => {
    const status = resolveContextStrategy({ CONTEXT_STRATEGY: 'keyword' })
    expect(status.resolved).toBe('keyword')
    expect(status.warnings).toEqual([])
  })

  it('falls back to full with a warning for unknown values', () => {
    const status = resolveContextStrategy({ CONTEXT_STRATEGY: 'unknown' })
    expect(status.resolved).toBe('full')
    expect(status.warnings[0]).toContain('Unknown CONTEXT_STRATEGY')
    expect(status.warnings[0]).toContain('keyword')
  })
})

describe('getProviderConfigStatus', () => {
  it('returns mock/mock/full defaults for empty env', () => {
    const status = getProviderConfigStatus({})
    expect(status.transcription.resolved).toBe('mock')
    expect(status.analysis.resolved).toBe('mock')
    expect(status.context.resolved).toBe('full')
    expect(status.transcription.warnings).toEqual([])
    expect(status.analysis.warnings).toEqual([])
    expect(status.context.warnings).toEqual([])
  })
})
