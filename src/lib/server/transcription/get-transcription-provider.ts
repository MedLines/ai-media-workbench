import type { TranscriptionProvider } from './types'
import { mockTranscriptionProvider } from './mock-transcription-provider'
import { localWhisperProvider } from './local-whisper-provider'
import { fasterWhisperProvider } from './faster-whisper-provider'

type ProviderName = 'mock' | 'local-whisper' | 'faster-whisper'

const VALID_PROVIDERS: ProviderName[] = ['mock', 'local-whisper', 'faster-whisper']

export function getTranscriptionProvider(): TranscriptionProvider {
  const raw = process.env.TRANSCRIPTION_PROVIDER ?? 'mock'

  if (!VALID_PROVIDERS.includes(raw as ProviderName)) {
    const message = `Unknown TRANSCRIPTION_PROVIDER "${raw}". Valid values: ${VALID_PROVIDERS.join(', ')}. Falling back to "mock".`
    console.warn(message)
    return mockTranscriptionProvider
  }

  switch (raw as ProviderName) {
    case 'faster-whisper':
      return fasterWhisperProvider
    case 'local-whisper':
      return localWhisperProvider
    case 'mock':
    default:
      return mockTranscriptionProvider
  }
}
