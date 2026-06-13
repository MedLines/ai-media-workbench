import type { TranscriptionProvider } from './types'
import { mockTranscriptionProvider } from './mock-transcription-provider'
import { localWhisperProvider } from './local-whisper-provider'
import { fasterWhisperProvider } from './faster-whisper-provider'
import { resolveTranscriptionProvider } from '@/lib/server/config/provider-config'

export function getTranscriptionProvider(): TranscriptionProvider {
  const status = resolveTranscriptionProvider()

  for (const warning of status.warnings) {
    console.warn(warning)
  }

  switch (status.resolved) {
    case 'faster-whisper':
      return fasterWhisperProvider
    case 'local-whisper':
      return localWhisperProvider
    case 'mock':
    default:
      return mockTranscriptionProvider
  }
}
