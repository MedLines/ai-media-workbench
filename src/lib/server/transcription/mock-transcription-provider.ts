import type { TranscriptionProvider, TranscriptionInput, TranscriptionOutcome } from './types'

const MOCK_SEGMENTS = [
  { text: 'Welcome to this episode of the show.', startMs: 0, endMs: 3500 },
  { text: 'Today we are exploring the boundaries of machine creativity.', startMs: 3500, endMs: 8200, speaker: 'Host' },
  { text: 'Can a machine truly be creative, or is it just recombining patterns?', startMs: 8200, endMs: 14500, speaker: 'Host' },
]

export const mockTranscriptionProvider: TranscriptionProvider = {
  async transcribe(_input: TranscriptionInput): Promise<TranscriptionOutcome> {
    return {
      success: true,
      segments: MOCK_SEGMENTS,
    }
  },
}