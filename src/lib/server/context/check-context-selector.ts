import { FullTranscriptContextSelector } from '@/lib/server/context/full-transcript-context-selector'
import type { TranscriptSegment } from '@/lib/workbench/types'

function makeSegments(count: number): TranscriptSegment[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `seg-${String(i + 1).padStart(2, '0')}`,
    startMs: i * 5000,
    endMs: (i + 1) * 5000,
    text: `Segment ${i + 1} text content about topic ${i % 3}.`,
    speaker: i % 2 === 0 ? 'Host' : 'Guest',
  }))
}

async function check() {
  console.log('Testing context selector behavior\n')

  const selector = new FullTranscriptContextSelector()

  console.log('1. Full-transcript strategy returns all segments...')
  const segments = makeSegments(10)
  const result = await selector.selectContext(segments, 'What is topic 0?')
  if (result.strategy !== 'full') {
    console.error(`   FAIL: Expected strategy "full", got "${result.strategy}"`)
    process.exit(1)
  }
  if (result.segments.length !== 10) {
    console.error(`   FAIL: Expected 10 segments, got ${result.segments.length}`)
    process.exit(1)
  }
  if (result.segments[0].id !== 'seg-01') {
    console.error(`   FAIL: Expected first segment id "seg-01", got "${result.segments[0].id}"`)
    process.exit(1)
  }
  console.log('   full-transcript strategy: OK')

  console.log('\n2. Segments preserve order and all fields...')
  for (let i = 0; i < result.segments.length; i++) {
    const seg = result.segments[i]
    const orig = segments[i]
    if (seg.id !== orig.id || seg.startMs !== orig.startMs || seg.endMs !== orig.endMs || seg.text !== orig.text || seg.speaker !== orig.speaker) {
      console.error(`   FAIL: Segment ${i} does not match original`)
      process.exit(1)
    }
  }
  console.log('   segment field preservation: OK')

  console.log('\n3. Truncation at 120 segments...')
  const largeSet = makeSegments(200)
  const largeResult = await selector.selectContext(largeSet, 'What is topic 1?')
  if (largeResult.segments.length !== 120) {
    console.error(`   FAIL: Expected 120 segments (cap), got ${largeResult.segments.length}`)
    process.exit(1)
  }
  if (largeResult.segments[119].id !== 'seg-120') {
    console.error(`   FAIL: Expected last segment id "seg-120", got "${largeResult.segments[119].id}"`)
    process.exit(1)
  }
  console.log('   120-segment cap: OK')

  console.log('\n4. Estimated token count is reasonable...')
  const tokenResult = await selector.selectContext(segments, 'question')
  if (tokenResult.estimatedTokens <= 0) {
    console.error(`   FAIL: Estimated tokens should be positive, got ${tokenResult.estimatedTokens}`)
    process.exit(1)
  }
  if (tokenResult.estimatedTokens > 10000) {
    console.error(`   FAIL: Estimated tokens seems too high for 10 segments: ${tokenResult.estimatedTokens}`)
    process.exit(1)
  }
  console.log(`   estimatedTokens for 10 segments: ${tokenResult.estimatedTokens}`)

  const largerResult = await selector.selectContext(makeSegments(120), 'question')
  if (largerResult.estimatedTokens <= tokenResult.estimatedTokens) {
    console.error(`   FAIL: 120 segments (${largerResult.estimatedTokens} tokens) should estimate more than 10 (${tokenResult.estimatedTokens})`)
    process.exit(1)
  }
  console.log(`   estimatedTokens for 120 segments: ${largerResult.estimatedTokens}`)
  console.log('   token estimation: OK')

  console.log('\n5. Empty transcript returns empty context...')
  const emptyResult = await selector.selectContext([], 'question')
  if (emptyResult.segments.length !== 0) {
    console.error(`   FAIL: Expected 0 segments for empty input, got ${emptyResult.segments.length}`)
    process.exit(1)
  }
  if (emptyResult.estimatedTokens !== 0) {
    console.error(`   FAIL: Expected 0 estimated tokens for empty input, got ${emptyResult.estimatedTokens}`)
    process.exit(1)
  }
  console.log('   empty transcript: OK')

  console.log('\n6. Question does not affect full-transcript strategy...')
  const resultA = await selector.selectContext(segments, 'creativity')
  const resultB = await selector.selectContext(segments, 'completely different question about patterns')
  if (resultA.segments.length !== resultB.segments.length) {
    console.error('   FAIL: Same input should produce same segment count regardless of question')
    process.exit(1)
  }
  if (resultA.estimatedTokens !== resultB.estimatedTokens) {
    console.error('   FAIL: Same input should produce same token estimate regardless of question')
    process.exit(1)
  }
  console.log('   question independence: OK')

  console.log('\n7. Segment IDs are preserved for citation mapping...')
  const idSet = new Set(result.segments.map((s) => s.id))
  for (const orig of segments) {
    if (!idSet.has(orig.id)) {
      console.error(`   FAIL: Original segment "${orig.id}" missing from context selection`)
      process.exit(1)
    }
  }
  console.log('   ID preservation: OK')

  console.log('\n8. Factory function returns FullTranscriptContextSelector...')
  const { getContextSelector } = await import('@/lib/server/context/get-context-selector')
  const factorySelector = getContextSelector()
  if (!(factorySelector instanceof FullTranscriptContextSelector)) {
    console.error('   FAIL: Default factory should return FullTranscriptContextSelector')
    process.exit(1)
  }
  const factoryResult = await factorySelector.selectContext(segments, 'test')
  if (factoryResult.strategy !== 'full') {
    console.error(`   FAIL: Factory result should have strategy "full", got "${factoryResult.strategy}"`)
    process.exit(1)
  }
  console.log('   factory function: OK')

  console.log('\nAll context selector checks passed.')
}

check().catch((err) => {
  console.error('Context selector check failed:', err)
  process.exit(1)
})