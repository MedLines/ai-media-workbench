import { describe, expect, it } from 'vitest'
import {
  buildTranscriptSrt,
  buildTranscriptVtt,
  formatSubtitleTimestamp,
  type TranscriptProject,
} from './transcript-formats'

const sampleProject: TranscriptProject = {
  title: 'Sample',
  description: '',
  transcript: [
    { startMs: 3500, endMs: 8200, speaker: 'Host', text: 'Opening line.' },
    { startMs: 8200, endMs: 14500, text: 'Follow-up without speaker.' },
  ],
}

describe('formatSubtitleTimestamp', () => {
  it('formats zero milliseconds', () => {
    expect(formatSubtitleTimestamp(0, ',')).toBe('00:00:00,000')
    expect(formatSubtitleTimestamp(0, '.')).toBe('00:00:00.000')
  })

  it('formats hours, minutes, seconds, and millis', () => {
    expect(formatSubtitleTimestamp(3_661_234, ',')).toBe('01:01:01,234')
    expect(formatSubtitleTimestamp(3_661_234, '.')).toBe('01:01:01.234')
  })
})

describe('buildTranscriptSrt', () => {
  it('builds numbered SRT blocks with comma timestamps and speaker prefix', () => {
    const output = buildTranscriptSrt(sampleProject)
    expect(output).toContain('1\n00:00:03,500 --> 00:00:08,200\nHost: Opening line.')
    expect(output).toContain('2\n00:00:08,200 --> 00:00:14,500\nFollow-up without speaker.')
    expect(output.startsWith('Sample')).toBe(false)
  })
})

describe('buildTranscriptVtt', () => {
  it('starts with WEBVTT and uses dot timestamps', () => {
    const output = buildTranscriptVtt(sampleProject)
    expect(output.startsWith('WEBVTT\n\n')).toBe(true)
    expect(output).toContain('00:00:03.500 --> 00:00:08.200')
    expect(output).toContain('Host: Opening line.')
    expect(output).toContain('00:00:08.200 --> 00:00:14.500')
    expect(output).toContain('Follow-up without speaker.')
  })
})
