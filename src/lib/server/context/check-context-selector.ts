import { applyMigrations } from '@/db/migrate'
import { replaceProjectTranscriptSegments, type ReplaceTranscriptSegmentInput } from '@/db/queries/update-transcript-segments'
import { updateTranscriptSegment } from '@/db/queries/update-transcript-segment'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { createMediaProject } from '@/db/queries/update-media-project'
import { FullTranscriptContextSelector } from '@/lib/server/context/full-transcript-context-selector'
import { KeywordContextSelector } from '@/lib/server/context/keyword-context-selector'
import type { TranscriptSegment } from '@/lib/workbench/types'

applyMigrations()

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

  const { resolveContextStrategy } = await import('@/lib/server/config/provider-config')
  const configStatus = resolveContextStrategy()
  console.log('Configuration:')
  console.log(`   requested=${configStatus.requested} resolved=${configStatus.resolved}`)
  for (const warning of configStatus.warnings) {
    console.log(`   warning: ${warning}`)
  }
  console.log('')

  // ── Full transcript selector ──────────────────────────────────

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
  const largerSet = makeSegments(120)
  const largerResult = await selector.selectContext(largerSet, 'question')
  if (largerResult.estimatedTokens <= tokenResult.estimatedTokens) {
    console.error(`   FAIL: 120 segments should estimate more than 10`)
    process.exit(1)
  }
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

  // ── Keyword selector ─────────────────────────────────────────

  console.log('\n9. Keyword selector: short transcript falls back to full strategy...')
  const kwSelector = new KeywordContextSelector()
  const shortSegments = makeSegments(20)
  const shortResult = await kwSelector.selectContext(shortSegments, 'creativity', { projectId: 'test-project' })
  if (shortResult.strategy !== 'full') {
    console.error(`   FAIL: Short transcript should use strategy "full", got "${shortResult.strategy}"`)
    process.exit(1)
  }
  if (shortResult.segments.length !== 20) {
    console.error(`   FAIL: Expected all 20 segments for short transcript, got ${shortResult.segments.length}`)
    process.exit(1)
  }
  console.log('   short transcript fallback: OK')

  // ── Set up project with FTS for keyword tests ────────────────

  console.log('\n10. Setting up project with FTS for keyword tests...')
  const testProjectId = `proj-ctx-kw-${Date.now()}`
  await createMediaProject({
    id: testProjectId,
    title: 'Context Keyword Check',
    description: 'Temporary project for keyword selector tests',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })

  const kwSegments: ReplaceTranscriptSegmentInput[] = Array.from({ length: 50 }, (_, i) => ({
    text: i < 5
      ? `Introduction to the podcast about artificial intelligence and machine learning.`
      : i < 15
        ? `The speaker discusses creativity and innovation in modern technology.`
        : i < 25
          ? `An exploration of how neural networks process patterns and data.`
          : i < 35
            ? `The debate around whether machines can truly be creative versus recombining patterns.`
            : `Final thoughts on the future of AI and human creativity working together.`,
    startMs: i * 10000,
    endMs: (i + 1) * 10000,
    speaker: i % 3 === 0 ? 'Host' : 'Guest',
  }))

  await replaceProjectTranscriptSegments(testProjectId, kwSegments)

  const project = await (await import('@/db/queries/get-media-project')).getMediaProjectById(testProjectId)
  if (!project || project.transcript.length !== 50) {
    console.error(`   FAIL: Expected 50 segments, got ${project?.transcript.length ?? 0}`)
    process.exit(1)
  }
  console.log(`   Created project with ${project.transcript.length} segments`)

  // ── Keyword selector: exact word match ────────────────────────

  console.log('\n11. Keyword selector: exact word match returns relevant segments...')
  const kwResult1 = await kwSelector.selectContext(project.transcript, 'creativity', { projectId: testProjectId })
  if (kwResult1.strategy !== 'keyword') {
    console.error(`   FAIL: Expected strategy "keyword" for 50-segment transcript, got "${kwResult1.strategy}"`)
    process.exit(1)
  }
  if (kwResult1.segments.length === 0) {
    console.error('   FAIL: Expected some segments from keyword match, got 0')
    process.exit(1)
  }
  const hasCreativeSeg = kwResult1.segments.some((s) => s.text.toLowerCase().includes('creat'))
  if (!hasCreativeSeg) {
    console.error('   FAIL: Expected at least one segment about "creativity" in results')
    process.exit(1)
  }
  console.log(`   keyword match returned ${kwResult1.segments.length} segments (strategy: ${kwResult1.strategy})`)

  // ── Keyword selector: neighbor expansion ──────────────────────

  console.log('\n12. Keyword selector: neighbor expansion includes surrounding segments...')
  const kwResult2 = await kwSelector.selectContext(project.transcript, 'neural networks', { projectId: testProjectId })
  if (kwResult2.segments.length < 2) {
    console.error(`   FAIL: Expected at least 2 segments with neighbor expansion, got ${kwResult2.segments.length}`)
    process.exit(1)
  }
  const matchedIds = kwResult2.segments.map((s) => s.id)
  const hasUnique = new Set(matchedIds).size === matchedIds.length
  if (!hasUnique) {
    console.error('   FAIL: Result contains duplicate segment IDs')
    process.exit(1)
  }
  console.log(`   neighbor expansion returned ${kwResult2.segments.length} unique segments`)

  // ── Keyword selector: dedupe and order preservation ───────────

  console.log('\n13. Keyword selector: results are in transcript order...')
  for (let i = 1; i < kwResult2.segments.length; i++) {
    if (kwResult2.segments[i].startMs < kwResult2.segments[i - 1].startMs) {
      console.error(`   FAIL: Segments not in order at index ${i}: ${kwResult2.segments[i - 1].startMs} > ${kwResult2.segments[i].startMs}`)
      process.exit(1)
    }
  }
  console.log('   order preservation: OK')

  // ── Keyword selector: no matches falls back to full ───────────

  console.log('\n14. Keyword selector: no FTS matches falls back to full strategy...')
  const kwResult3 = await kwSelector.selectContext(project.transcript, 'xyzzyplughnonexistent', { projectId: testProjectId })
  if (kwResult3.strategy !== 'full') {
    console.error(`   FAIL: Expected strategy "full" for no matches, got "${kwResult3.strategy}"`)
    process.exit(1)
  }
  if (kwResult3.segments.length !== 50) {
    console.error(`   FAIL: Expected all 50 segments as fallback, got ${kwResult3.segments.length}`)
    process.exit(1)
  }
  console.log('   no-match fallback: OK')

  // ── Keyword selector: no projectId falls back to full ────────

  console.log('\n15. Keyword selector: no projectId falls back to full strategy...')
  const kwResult4 = await kwSelector.selectContext(project.transcript, 'creativity')
  if (kwResult4.strategy !== 'full') {
    console.error(`   FAIL: Expected strategy "full" without projectId, got "${kwResult4.strategy}"`)
    process.exit(1)
  }
  console.log('   no-projectId fallback: OK')

  // ── Keyword selector: empty question terms falls back to full

  console.log('\n16. Keyword selector: stop-word-only question falls back to full...')
  const kwResult5 = await kwSelector.selectContext(project.transcript, 'what is the a an', { projectId: testProjectId })
  if (kwResult5.strategy !== 'full') {
    console.error(`   FAIL: Expected strategy "full" for stop-word question, got "${kwResult5.strategy}"`)
    process.exit(1)
  }
  console.log('   stop-word fallback: OK')

  // ── FTS sync: edited segment updates FTS ──────────────────────

  console.log('\n17. FTS sync: edited segment updates search results...')
  const firstSegmentId = project.transcript[0].id
  await updateTranscriptSegment(firstSegmentId, testProjectId, {
    text: 'Quantum computing breakthrough in qubit stability research.',
  })
  const projectAfterEdit = await (await import('@/db/queries/get-media-project')).getMediaProjectById(testProjectId)
  if (!projectAfterEdit) {
    console.error('   FAIL: Project not found after edit')
    process.exit(1)
  }
  const kwResult6 = await kwSelector.selectContext(projectAfterEdit.transcript, 'quantum', { projectId: testProjectId })
  if (kwResult6.strategy !== 'keyword') {
    console.error(`   FAIL: Expected strategy "keyword" after FTS update, got "${kwResult6.strategy}"`)
    process.exit(1)
  }
  const hasQuantumSeg = kwResult6.segments.some((s) => s.text.toLowerCase().includes('quantum'))
  if (!hasQuantumSeg) {
    console.error('   FAIL: Expected to find "quantum" segment after FTS update')
    process.exit(1)
  }
  console.log('   FTS update after segment edit: OK')

  // ── FTS sync: replaced transcript rebuilds FTS ────────────────

  console.log('\n18. FTS sync: replaced transcript rebuilds search...')
  const newSegments = Array.from({ length: 40 }, (_, i) => ({
    text: i < 10
      ? `Discussion about blockchain and decentralized systems in modern tech.`
      : i < 20
        ? `The speaker explores space exploration innovations and rocket science.`
        : i < 30
          ? `A deep dive into cybersecurity and encryption protocols.`
          : `Wrapping up with thoughts on digital transformation and cloud computing.`,
    startMs: i * 10000,
    endMs: (i + 1) * 10000,
    speaker: i % 2 === 0 ? 'Moderator' : 'Panelist',
  }))
  await replaceProjectTranscriptSegments(testProjectId, newSegments)

  const updatedProject = await (await import('@/db/queries/get-media-project')).getMediaProjectById(testProjectId)
  if (!updatedProject || updatedProject.transcript.length !== 40) {
    console.error(`   FAIL: Expected 40 segments after replace, got ${updatedProject?.transcript.length ?? 0}`)
    process.exit(1)
  }

  const kwResult7 = await kwSelector.selectContext(updatedProject.transcript, 'blockchain', { projectId: testProjectId })
  if (kwResult7.strategy !== 'keyword') {
    console.error(`   FAIL: Expected strategy "keyword" after rebuild, got "${kwResult7.strategy}"`)
    process.exit(1)
  }
  const hasBlockchainSeg = kwResult7.segments.some((s) => s.text.toLowerCase().includes('blockchain'))
  if (!hasBlockchainSeg) {
    console.error('   FAIL: Expected to find "blockchain" segment after FTS rebuild')
    process.exit(1)
  }

  const kwResult8 = await kwSelector.selectContext(updatedProject.transcript, 'quantum', { projectId: testProjectId })
  if (kwResult8.strategy !== 'full') {
    console.error(`   FAIL: Expected "full" strategy for term not in new transcript, got "${kwResult8.strategy}"`)
    process.exit(1)
  }
  console.log('   FTS rebuild after replace: OK')

  // ── Factory function: keyword strategy ────────────────────────

  console.log('\n19. Factory function: CONTEXT_STRATEGY=keyword returns KeywordContextSelector...')
  const originalEnv = process.env.CONTEXT_STRATEGY
  process.env.CONTEXT_STRATEGY = 'keyword'
  const { getContextSelector: getKw } = await import('@/lib/server/context/get-context-selector')
  const kwFactory = getKw('keyword')
  if (!(kwFactory instanceof KeywordContextSelector)) {
    console.error('   FAIL: keyword factory should return KeywordContextSelector')
    process.exit(1)
  }
  process.env.CONTEXT_STRATEGY = originalEnv
  console.log('   keyword factory: OK')

  // ── Clean up ─────────────────────────────────────────────────

  console.log('\n20. Cleaning up...')
  await deleteMediaProject(testProjectId)
  console.log('   Deleted test project')

  console.log('\nAll context selector checks passed.')
}

check().catch((err) => {
  console.error('Context selector check failed:', err)
  process.exit(1)
})