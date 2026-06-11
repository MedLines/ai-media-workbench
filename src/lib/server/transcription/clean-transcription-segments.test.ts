import { describe, expect, it } from 'vitest'
import { cleanTranscriptionSegments } from './clean-transcription-segments'

describe('cleanTranscriptionSegments', () => {
  it('1. normal valid speech is preserved', () => {
    const result = cleanTranscriptionSegments([
      { text: 'Hello and welcome to the show.', startMs: 0, endMs: 3500 },
      { text: 'Today we are talking about creativity.', startMs: 3500, endMs: 7200, speaker: 'Host' },
      { text: 'Can machines be creative?', startMs: 7200, endMs: 10500 },
    ])
    expect(result.segments).toHaveLength(3)
    expect(result.stats.originalCount).toBe(3)
    expect(result.stats.cleanedCount).toBe(3)
    expect(result.stats.droppedCount).toBe(0)
    expect(result.segments[0].text).toBe('Hello and welcome to the show.')
    expect(result.segments[1].speaker).toBe('Host')
  })

  it('2. empty text segments are removed', () => {
    const result = cleanTranscriptionSegments([
      { text: '   ', startMs: 0, endMs: 1000 },
      { text: '', startMs: 1000, endMs: 2000 },
      { text: 'Valid text', startMs: 2000, endMs: 3000 },
    ])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].text).toBe('Valid text')
    expect(result.stats.droppedCount).toBe(2)
  })

  it('3. punctuation-only segments are removed', () => {
    const result = cleanTranscriptionSegments([
      { text: '.', startMs: 0, endMs: 500 },
      { text: '...', startMs: 500, endMs: 1000 },
      { text: '---', startMs: 1000, endMs: 1500 },
      { text: 'Valid segment here.', startMs: 1500, endMs: 3000 },
    ])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].text).toBe('Valid segment here.')
  })

  it('4. invalid timing segments are removed', () => {
    const result = cleanTranscriptionSegments([
      { text: 'Bad timing', startMs: 5000, endMs: 3000 },
      { text: 'Zero duration', startMs: 1000, endMs: 999 },
      { text: 'Valid timing', startMs: 0, endMs: 1000 },
    ])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].text).toBe('Valid timing')
  })

  it('5. equal startMs and endMs (zero duration) is preserved for real speech', () => {
    const result = cleanTranscriptionSegments([{ text: 'A single moment', startMs: 1000, endMs: 1000 }])
    expect(result.segments).toHaveLength(1)
  })

  it('6. isolated valid short words are preserved', () => {
    const result = cleanTranscriptionSegments([
      { text: 'Yes', startMs: 0, endMs: 500 },
      { text: 'No', startMs: 500, endMs: 1000 },
      { text: 'Go', startMs: 1000, endMs: 1500 },
    ])
    expect(result.segments).toHaveLength(3)
  })

  it('7. repeated "You" junk pattern is removed', () => {
    const raw = []
    for (let i = 0; i < 120; i++) {
      raw.push({ text: 'You', startMs: i * 5000, endMs: (i + 1) * 5000 })
    }
    raw.push({ text: 'Thank you for listening to our podcast about art.', startMs: 600000, endMs: 605000 })
    raw.push({ text: 'We hope you enjoyed the show.', startMs: 605000, endMs: 610000 })
    const result = cleanTranscriptionSegments(raw)
    expect(result.segments).toHaveLength(2)
    expect(result.stats.droppedCount).toBe(120)
    expect(result.stats.topDroppedTexts['You']).toBe(120)
  })

  it('8. repeated tiny junk mixed with silence is removed', () => {
    const result = cleanTranscriptionSegments([
      { text: '...', startMs: 0, endMs: 500 },
      { text: 'Mm', startMs: 500, endMs: 1000 },
      { text: 'Mm', startMs: 1000, endMs: 1500 },
      { text: 'Mm', startMs: 1500, endMs: 2000 },
      { text: 'Mm', startMs: 2000, endMs: 2500 },
      { text: 'Mm', startMs: 2500, endMs: 3000 },
      { text: 'The show begins now.', startMs: 3000, endMs: 5000 },
    ])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].text).toBe('The show begins now.')
  })

  it('9. segment with high no_speech_prob and short text is removed', () => {
    const result = cleanTranscriptionSegments([
      { text: 'You', startMs: 0, endMs: 500, noSpeechProb: 0.85 },
      { text: 'Welcome to the program.', startMs: 500, endMs: 3000, noSpeechProb: 0.1 },
    ])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].text).toBe('Welcome to the program.')
  })

  it('10. segment with high no_speech_prob but meaningful text is preserved', () => {
    const result = cleanTranscriptionSegments([
      {
        text: 'The presentation will cover three main topics today.',
        startMs: 0,
        endMs: 5000,
        noSpeechProb: 0.7,
      },
    ])
    expect(result.segments).toHaveLength(1)
  })

  it('11. segment with very low avg_logprob and junk text is removed', () => {
    const result = cleanTranscriptionSegments([
      { text: 'Uh', startMs: 0, endMs: 300, avgLogprob: -2.5 },
      { text: 'We begin with an overview.', startMs: 300, endMs: 3000, avgLogprob: -0.3 },
    ])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].text).toBe('We begin with an overview.')
  })

  it('12. segment with low avg_logprob but meaningful text is preserved', () => {
    const result = cleanTranscriptionSegments([
      {
        text: 'This is a longer sentence that should be kept despite low confidence.',
        startMs: 0,
        endMs: 5000,
        avgLogprob: -2.0,
      },
    ])
    expect(result.segments).toHaveLength(1)
  })

  it('13. short isolated word not in a junk cluster is preserved', () => {
    const result = cleanTranscriptionSegments([
      { text: 'Okay', startMs: 0, endMs: 500 },
      { text: 'Now let us discuss the main topic of the day.', startMs: 500, endMs: 5000 },
      { text: 'Sure', startMs: 5000, endMs: 5500 },
    ])
    expect(result.segments).toHaveLength(3)
  })

  it('14. text trimming is applied', () => {
    const result = cleanTranscriptionSegments([{ text: '  Hello world  ', startMs: 0, endMs: 1000 }])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].text).toBe('Hello world')
  })

  it('15. mixed junk and real speech scenario', () => {
    const result = cleanTranscriptionSegments([
      { text: 'You', startMs: 0, endMs: 1000 },
      { text: 'You', startMs: 1000, endMs: 2000 },
      { text: 'You', startMs: 2000, endMs: 3000 },
      { text: 'You', startMs: 3000, endMs: 4000 },
      { text: 'You', startMs: 4000, endMs: 5000 },
      { text: 'Welcome to the show, everyone.', startMs: 5000, endMs: 8000 },
      { text: '.', startMs: 8000, endMs: 8500 },
      { text: 'You', startMs: 8500, endMs: 9500 },
      { text: 'You', startMs: 9500, endMs: 10500 },
      { text: 'You', startMs: 10500, endMs: 11500 },
      { text: 'Today we discuss AI.', startMs: 11500, endMs: 15000 },
    ])
    expect(result.segments).toHaveLength(2)
  })

  it('16. preserves id and speaker fields', () => {
    const result = cleanTranscriptionSegments([
      { text: 'Hello there.', startMs: 0, endMs: 1000, id: 'seg-abc', speaker: 'Host' },
    ])
    expect(result.segments).toHaveLength(1)
    expect(result.segments[0].id).toBe('seg-abc')
    expect(result.segments[0].speaker).toBe('Host')
  })

  it('17. no logging when no segments are dropped', () => {
    const result = cleanTranscriptionSegments([
      { text: 'Just a normal sentence.', startMs: 0, endMs: 2000 },
      { text: 'And another one here too.', startMs: 2000, endMs: 4000 },
    ])
    expect(result.stats.droppedCount).toBe(0)
    expect(Object.keys(result.stats.topDroppedTexts)).toHaveLength(0)
  })
})
