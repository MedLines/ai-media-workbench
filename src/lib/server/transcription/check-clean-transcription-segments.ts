import { cleanTranscriptionSegments } from './clean-transcription-segments'

let failures = 0

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`   FAIL: ${message}`)
    failures++
  } else {
    console.log(`   OK: ${message}`)
  }
}

function check() {
  console.log('Testing transcript cleanup\n')

  console.log('1. Normal valid speech is preserved...')
  {
    const result = cleanTranscriptionSegments([
      { text: 'Hello and welcome to the show.', startMs: 0, endMs: 3500 },
      { text: 'Today we are talking about creativity.', startMs: 3500, endMs: 7200, speaker: 'Host' },
      { text: 'Can machines be creative?', startMs: 7200, endMs: 10500 },
    ])
    assert(result.segments.length === 3, `expected 3 segments, got ${result.segments.length}`)
    assert(result.stats.originalCount === 3, `expected originalCount 3, got ${result.stats.originalCount}`)
    assert(result.stats.cleanedCount === 3, `expected cleanedCount 3, got ${result.stats.cleanedCount}`)
    assert(result.stats.droppedCount === 0, `expected droppedCount 0, got ${result.stats.droppedCount}`)
    assert(result.segments[0].text === 'Hello and welcome to the show.', `text mismatch: ${result.segments[0].text}`)
    assert(result.segments[1].speaker === 'Host', `speaker mismatch: ${result.segments[1].speaker}`)
  }

  console.log('\n2. Empty text segments are removed...')
  {
    const result = cleanTranscriptionSegments([
      { text: '   ', startMs: 0, endMs: 1000 },
      { text: '', startMs: 1000, endMs: 2000 },
      { text: 'Valid text', startMs: 2000, endMs: 3000 },
    ])
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].text === 'Valid text', `text mismatch: ${result.segments[0].text}`)
    assert(result.stats.droppedCount === 2, `expected 2 dropped, got ${result.stats.droppedCount}`)
  }

  console.log('\n3. Punctuation-only segments are removed...')
  {
    const result = cleanTranscriptionSegments([
      { text: '.', startMs: 0, endMs: 500 },
      { text: '...', startMs: 500, endMs: 1000 },
      { text: '---', startMs: 1000, endMs: 1500 },
      { text: 'Valid segment here.', startMs: 1500, endMs: 3000 },
    ])
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].text === 'Valid segment here.', `text mismatch: ${result.segments[0].text}`)
  }

  console.log('\n4. Invalid timing segments are removed...')
  {
    const result = cleanTranscriptionSegments([
      { text: 'Bad timing', startMs: 5000, endMs: 3000 },
      { text: 'Zero duration', startMs: 1000, endMs: 999 },
      { text: 'Valid timing', startMs: 0, endMs: 1000 },
    ])
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].text === 'Valid timing', `text mismatch: ${result.segments[0].text}`)
  }

  console.log('\n5. Equal startMs and endMs (zero duration) is preserved for real speech...')
  {
    const result = cleanTranscriptionSegments([
      { text: 'A single moment', startMs: 1000, endMs: 1000 },
    ])
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
  }

  console.log('\n6. Isolated valid short words are preserved...')
  {
    const result = cleanTranscriptionSegments([
      { text: 'Yes', startMs: 0, endMs: 500 },
      { text: 'No', startMs: 500, endMs: 1000 },
      { text: 'Go', startMs: 1000, endMs: 1500 },
    ])
    assert(result.segments.length === 3, `expected 3 segments, got ${result.segments.length}`)
  }

  console.log('\n7. Repeated "You" junk pattern is removed...')
  {
    const raw = []
    for (let i = 0; i < 120; i++) {
      raw.push({ text: 'You', startMs: i * 5000, endMs: (i + 1) * 5000 })
    }
    raw.push({ text: 'Thank you for listening to our podcast about art.', startMs: 600000, endMs: 605000 })
    raw.push({ text: 'We hope you enjoyed the show.', startMs: 605000, endMs: 610000 })
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 2, `expected 2 segments (real speech preserved), got ${result.segments.length}`)
    assert(result.stats.droppedCount === 120, `expected 120 dropped, got ${result.stats.droppedCount}`)
    assert(result.stats.topDroppedTexts['You'] === 120, `expected You:120 in topDroppedTexts, got ${JSON.stringify(result.stats.topDroppedTexts)}`)
  }

  console.log('\n8. Repeated tiny junk mixed with silence is removed...')
  {
    const raw = [
      { text: '...', startMs: 0, endMs: 500 },
      { text: 'Mm', startMs: 500, endMs: 1000 },
      { text: 'Mm', startMs: 1000, endMs: 1500 },
      { text: 'Mm', startMs: 1500, endMs: 2000 },
      { text: 'Mm', startMs: 2000, endMs: 2500 },
      { text: 'Mm', startMs: 2500, endMs: 3000 },
      { text: 'The show begins now.', startMs: 3000, endMs: 5000 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].text === 'The show begins now.', `text mismatch: ${result.segments[0].text}`)
  }

  console.log('\n9. Segment with high no_speech_prob and short text is removed...')
  {
    const raw = [
      { text: 'You', startMs: 0, endMs: 500, noSpeechProb: 0.85 },
      { text: 'Welcome to the program.', startMs: 500, endMs: 3000, noSpeechProb: 0.1 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].text === 'Welcome to the program.', `text mismatch: ${result.segments[0].text}`)
  }

  console.log('\n10. Segment with high no_speech_prob but meaningful text is preserved...')
  {
    const raw = [
      { text: 'The presentation will cover three main topics today.', startMs: 0, endMs: 5000, noSpeechProb: 0.7 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
  }

  console.log('\n11. Segment with very low avg_logprob and junk text is removed...')
  {
    const raw = [
      { text: 'Uh', startMs: 0, endMs: 300, avgLogprob: -2.5 },
      { text: 'We begin with an overview.', startMs: 300, endMs: 3000, avgLogprob: -0.3 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].text === 'We begin with an overview.', `text mismatch: ${result.segments[0].text}`)
  }

  console.log('\n12. Segment with low avg_logprob but meaningful text is preserved...')
  {
    const raw = [
      { text: 'This is a longer sentence that should be kept despite low confidence.', startMs: 0, endMs: 5000, avgLogprob: -2.0 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
  }

  console.log('\n13. Short isolated word not in a junk cluster is preserved...')
  {
    const raw = [
      { text: 'Okay', startMs: 0, endMs: 500 },
      { text: 'Now let us discuss the main topic of the day.', startMs: 500, endMs: 5000 },
      { text: 'Sure', startMs: 5000, endMs: 5500 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 3, `expected 3 segments, got ${result.segments.length}`)
  }

  console.log('\n14. Text trimming is applied...')
  {
    const raw = [
      { text: '  Hello world  ', startMs: 0, endMs: 1000 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].text === 'Hello world', `text not trimmed: "${result.segments[0].text}"`)
  }

  console.log('\n15. Mixed junk and real speech scenario...')
  {
    const raw = [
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
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 2, `expected 2 segments (real speech), got ${result.segments.length}`)
  }

  console.log('\n16. Preserves id and speaker fields...')
  {
    const raw = [
      { text: 'Hello there.', startMs: 0, endMs: 1000, id: 'seg-abc', speaker: 'Host' },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.segments.length === 1, `expected 1 segment, got ${result.segments.length}`)
    assert(result.segments[0].id === 'seg-abc', `id not preserved: ${result.segments[0].id}`)
    assert(result.segments[0].speaker === 'Host', `speaker not preserved: ${result.segments[0].speaker}`)
  }

  console.log('\n17. No logging when no segments are dropped...')
  {
    const raw = [
      { text: 'Just a normal sentence.', startMs: 0, endMs: 2000 },
      { text: 'And another one here too.', startMs: 2000, endMs: 4000 },
    ]
    const result = cleanTranscriptionSegments(raw)
    assert(result.stats.droppedCount === 0, `expected 0 dropped, got ${result.stats.droppedCount}`)
    assert(Object.keys(result.stats.topDroppedTexts).length === 0, `expected empty topDroppedTexts, got ${JSON.stringify(result.stats.topDroppedTexts)}`)
  }

  if (failures > 0) {
    console.error(`\n${failures} check(s) failed.`)
    process.exit(1)
  }

  console.log('\nAll transcript cleanup checks passed.')
}

check()