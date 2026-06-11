import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { answerProjectQuestion, parseAnswerModelOutput } from '@/lib/server/answer-project-question'

async function check() {
  console.log('Testing project Q&A answer generation\n')

  console.log('1. Creating temp local project...')
  const projectId = `proj-qa-check-${Date.now()}`
  await createMediaProject({
    id: projectId,
    title: 'Q&A Check',
    description: 'Temporary project for Q&A check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log(`   Created: ${projectId}`)

  console.log('\n2. Adding transcript segments...')
  const segmentResult = await replaceProjectTranscriptSegments(projectId, [
    { text: 'Welcome to the podcast about artificial intelligence.', startMs: 0, endMs: 5000 },
    { text: 'Today we are discussing whether machines can be truly creative.', startMs: 5000, endMs: 12000, speaker: 'Host' },
    { text: 'Some argue that AI is just recombining existing patterns without understanding.', startMs: 12000, endMs: 20000, speaker: 'Host' },
    { text: 'But others see genuine novelty in AI-generated artwork and music.', startMs: 20000, endMs: 28000, speaker: 'Guest' },
    { text: 'The question of intentionality remains open for debate.', startMs: 28000, endMs: 35000, speaker: 'Guest' },
    { text: 'Let us wrap up with some final thoughts on creativity.', startMs: 35000, endMs: 42000, speaker: 'Host' },
  ])
  console.log(`   Inserted ${segmentResult.insertedCount} segments`)

  console.log('\n3. Testing answerProjectQuestion with mock provider...')
  const answerResult = await answerProjectQuestion(projectId, 'What does the transcript say about creativity?')
  if (!answerResult.success) {
    console.error(`   FAIL: ${answerResult.error}`)
    process.exit(1)
  }
  console.log(`   Blocks: ${answerResult.result.blocks.length}`)
  console.log(`   Citations: ${answerResult.result.citations.ranges.length}`)
  for (const cit of answerResult.result.citations.ranges) {
    console.log(`     segment_id=${cit.segmentId} ${cit.startMs}-${cit.endMs}ms`)
  }

  if (answerResult.result.blocks.length === 0) {
    console.error('   FAIL: Answer should have at least one block')
    process.exit(1)
  }
  if (answerResult.result.citations.ranges.length === 0) {
    console.error('   FAIL: Answer should have at least one citation')
    process.exit(1)
  }
  for (const cit of answerResult.result.citations.ranges) {
    if (!cit.segmentId) {
      console.error('   FAIL: Citation should have a segmentId')
      process.exit(1)
    }
  }
  console.log('   Mock Q&A: OK')

  console.log('\n4. Testing with project with no transcript...')
  const emptyProjectId = `proj-qa-check-empty-${Date.now()}`
  await createMediaProject({
    id: emptyProjectId,
    title: 'Empty Q&A Project',
    description: 'No transcript',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  const emptyResult = await answerProjectQuestion(emptyProjectId, 'What is this about?')
  if (emptyResult.success) {
    console.error('   FAIL: Should have rejected project with no transcript')
    process.exit(1)
  }
  console.log(`   Correctly rejected: ${emptyResult.error}`)

  console.log('\n5. Testing with nonexistent project...')
  const notFoundResult = await answerProjectQuestion('proj-nonexistent-99999', 'What is this?')
  if (notFoundResult.success) {
    console.error('   FAIL: Should have rejected nonexistent project')
    process.exit(1)
  }
  console.log(`   Correctly rejected: ${notFoundResult.error}`)

  console.log('\n6. Testing that citations reference valid segment IDs...')
  const project = await getMediaProjectById(projectId)
  if (!project) {
    console.error('   FAIL: Project not found')
    process.exit(1)
  }
  const validIds = new Set(project.transcript.map((seg) => seg.id))
  for (const cit of answerResult.result.citations.ranges) {
    if (!validIds.has(cit.segmentId)) {
      console.error(`   FAIL: Citation references unknown segment_id "${cit.segmentId}"`)
      process.exit(1)
    }
  }
  console.log('   All citations reference valid segment IDs: OK')

  console.log('\n7. Testing answer with keyword-matching question...')
  const keywordResult = await answerProjectQuestion(projectId, 'patterns')
  if (!keywordResult.success) {
    console.error(`   FAIL: ${keywordResult.error}`)
    process.exit(1)
  }
  if (keywordResult.result.blocks.length === 0) {
    console.error('   FAIL: Keyword answer should have blocks')
    process.exit(1)
  }
  if (keywordResult.result.citations.ranges.length === 0) {
    console.error('   FAIL: Keyword answer should have at least one citation')
    process.exit(1)
  }
  const keywordPreview = keywordResult.result.blocks
    .map((block) => (block.kind === 'list' ? block.items.join('; ') : block.text))
    .join(' ')
  console.log(`   Keyword answer: ${keywordPreview.substring(0, 80)}...`)
  console.log(`   Keyword citations: ${keywordResult.result.citations.ranges.length}`)
  console.log('   Keyword matching: OK')

  console.log('\n8. Testing parseAnswerModelOutput helpers...')

  const sampleTranscript = [
    { id: 'seg-a', startMs: 0, endMs: 5000, text: 'Hello and welcome to the show.' },
    { id: 'seg-b', startMs: 5000, endMs: 15000, text: 'We discuss important topics here.' },
    { id: 'seg-c', startMs: 15000, endMs: 30000, text: 'Creativity is the main focus.' },
  ]

  // 8a. Canonical { answer, citations } shape
  const canonicalJson = JSON.stringify({
    answer: 'The show discusses creativity.',
    citations: [
      { segment_id: 'seg-c', startMs: 15000, endMs: 30000 },
    ],
  })
  const parsedCanonical = parseAnswerModelOutput(canonicalJson, sampleTranscript)
  if (!parsedCanonical.structured) {
    console.error(`   FAIL: Should parse canonical JSON. Error: ${parsedCanonical.error}`)
    process.exit(1)
  }
  if (parsedCanonical.structured.blocks.length !== 1 || parsedCanonical.structured.blocks[0].kind !== 'paragraph') {
    console.error('   FAIL: Legacy answer should wrap to a single paragraph block')
    process.exit(1)
  }
  if (parsedCanonical.structured.citations.ranges.length !== 1) {
    console.error(`   FAIL: Expected 1 citation, got ${parsedCanonical.structured.citations.ranges.length}`)
    process.exit(1)
  }
  if (parsedCanonical.structured.citations.ranges[0].segmentId !== 'seg-c') {
    console.error(`   FAIL: Expected segment_id "seg-c", got "${parsedCanonical.structured.citations.ranges[0].segmentId}"`)
    process.exit(1)
  }
  console.log('   8a. Canonical { answer, citations } shape: OK')

  // 8b. Multiple citations
  const multiCitationJson = JSON.stringify({
    answer: 'The show covers multiple topics.',
    citations: [
      { segment_id: 'seg-a', startMs: 0, endMs: 5000 },
      { segment_id: 'seg-c', startMs: 15000, endMs: 30000 },
    ],
  })
  const parsedMulti = parseAnswerModelOutput(multiCitationJson, sampleTranscript)
  if (!parsedMulti.structured || parsedMulti.structured.citations.ranges.length !== 2) {
    console.error(`   FAIL: Expected 2 citations, got ${parsedMulti.structured?.citations.ranges.length ?? 0}`)
    process.exit(1)
  }
  console.log('   8b. Multiple citations: OK')

  // 8c. Unknown segment_id (should be skipped)
  const unknownSegJson = JSON.stringify({
    answer: 'Some answer.',
    citations: [
      { segment_id: 'seg-unknown', startMs: 0, endMs: 5000 },
      { segment_id: 'seg-a', startMs: 0, endMs: 5000 },
    ],
  })
  const parsedUnknown = parseAnswerModelOutput(unknownSegJson, sampleTranscript)
  if (!parsedUnknown.structured || parsedUnknown.structured.citations.ranges.length !== 1) {
    console.error(`   FAIL: Should have 1 valid citation (skipping unknown), got ${parsedUnknown.structured?.citations.ranges.length ?? 0}`)
    process.exit(1)
  }
  if (parsedUnknown.structured.citations.ranges[0].segmentId !== 'seg-a') {
    console.error(`   FAIL: Valid citation should be seg-a, got ${parsedUnknown.structured.citations.ranges[0].segmentId}`)
    process.exit(1)
  }
  console.log('   8c. Unknown segment_id skipped: OK')

  // 8d. All unknown segment_ids (should get error about invalid citations)
  const allUnknownJson = JSON.stringify({
    answer: 'Some answer.',
    citations: [
      { segment_id: 'seg-unknown-1', startMs: 0, endMs: 5000 },
    ],
  })
  const parsedAllUnknown = parseAnswerModelOutput(allUnknownJson, sampleTranscript)
  if (!parsedAllUnknown.error) {
    console.error('   FAIL: Should return error when all citations are invalid')
    process.exit(1)
  }
  if (parsedAllUnknown.retryReason !== 'invalid_citations') {
    console.error(`   FAIL: retryReason should be "invalid_citations", got "${parsedAllUnknown.retryReason}"`)
    process.exit(1)
  }
  console.log('   8d. All unknown segment_ids: OK')

  // 8e. Empty answer (should be rejected)
  const emptyAnswerJson = JSON.stringify({
    answer: '',
    citations: [{ segment_id: 'seg-a', startMs: 0, endMs: 5000 }],
  })
  const parsedEmptyAnswer = parseAnswerModelOutput(emptyAnswerJson, sampleTranscript)
  if (!parsedEmptyAnswer.error) {
    console.error('   FAIL: Should reject empty answer')
    process.exit(1)
  }
  if (parsedEmptyAnswer.retryReason !== 'empty_answer') {
    console.error(`   FAIL: retryReason should be "empty_answer", got "${parsedEmptyAnswer.retryReason}"`)
    process.exit(1)
  }
  console.log('   8e. Empty answer rejected: OK')

  // 8f. No citations when transcript has content (should be flagged)
  const noCitationsJson = JSON.stringify({
    answer: 'The transcript discusses creativity.',
    citations: [],
  })
  const parsedNoCitations = parseAnswerModelOutput(noCitationsJson, sampleTranscript)
  if (!parsedNoCitations.error) {
    console.error('   FAIL: Should flag missing citations when transcript has content')
    process.exit(1)
  }
  if (parsedNoCitations.retryReason !== 'no_citations') {
    console.error(`   FAIL: retryReason should be "no_citations", got "${parsedNoCitations.retryReason}"`)
    process.exit(1)
  }
  console.log('   8f. No citations flagged: OK')

  // 8g. No citations when transcript is empty (should be fine)
  const emptyTranscript: typeof sampleTranscript = []
  const parsedNoCitationsEmpty = parseAnswerModelOutput(noCitationsJson, emptyTranscript)
  if (parsedNoCitationsEmpty.error) {
    console.error(`   FAIL: Should not flag missing citations for empty transcript. Error: ${parsedNoCitationsEmpty.error}`)
    process.exit(1)
  }
  console.log('   8g. No citations with empty transcript (OK): OK')

  // 8h. JSON in markdown code fence
  const fencedJson = '```json\n' + JSON.stringify({
    answer: 'The show is about creativity.',
    citations: [{ segment_id: 'seg-c', startMs: 15000, endMs: 30000 }],
  }) + '\n```'
  const parsedFenced = parseAnswerModelOutput(fencedJson, sampleTranscript)
  if (!parsedFenced.structured) {
    console.error(`   FAIL: Should parse fenced JSON. Error: ${parsedFenced.error}`)
    process.exit(1)
  }
  console.log('   8h. JSON in markdown code fence: OK')

  // 8i. Prose-wrapped JSON
  const proseWrapped = 'Here is the answer:\n' + JSON.stringify({
    answer: 'Creativity is the focus.',
    citations: [{ segment_id: 'seg-c', startMs: 15000, endMs: 30000 }],
  }) + '\nEnd.'
  const parsedProse = parseAnswerModelOutput(proseWrapped, sampleTranscript)
  if (!parsedProse.structured) {
    console.error(`   FAIL: Should parse prose-wrapped JSON. Error: ${parsedProse.error}`)
    process.exit(1)
  }
  console.log('   8i. Prose-wrapped JSON: OK')

  // 8j. Plain text (no JSON)
  const plainText = 'This is just text, no JSON at all.'
  const parsedPlainText = parseAnswerModelOutput(plainText, sampleTranscript)
  if (!parsedPlainText.error) {
    console.error('   FAIL: Should return error for plain text')
    process.exit(1)
  }
  console.log('   8j. Plain text (no JSON): OK')

  // 8k. Bare string instead of object
  const bareString = JSON.stringify('just a string')
  const parsedBareString = parseAnswerModelOutput(bareString, sampleTranscript)
  if (!parsedBareString.error) {
    console.error('   FAIL: Should reject bare string')
    process.exit(1)
  }
  console.log('   8k. Bare string rejected: OK')

  // 8l. Missing startMs/endMs (should use defaults from segment)
  const missingMsJson = JSON.stringify({
    answer: 'The welcome segment introduces the show.',
    citations: [{ segment_id: 'seg-a' }],
  })
  const parsedMissingMs = parseAnswerModelOutput(missingMsJson, sampleTranscript)
  if (!parsedMissingMs.structured) {
    console.error(`   FAIL: Should accept citation with missing startMs/endMs. Error: ${parsedMissingMs.error}`)
    process.exit(1)
  }
  if (parsedMissingMs.structured.citations.ranges[0].startMs !== 0) {
    console.error(`   FAIL: Should default startMs to segment's startMs. Got ${parsedMissingMs.structured.citations.ranges[0].startMs}`)
    process.exit(1)
  }
  if (parsedMissingMs.structured.citations.ranges[0].endMs !== 5000) {
    console.error(`   FAIL: Should default endMs to segment's endMs. Got ${parsedMissingMs.structured.citations.ranges[0].endMs}`)
    process.exit(1)
  }
  console.log('   8l. Missing startMs/endMs defaults to segment values: OK')

  // 8m. segmentId (camelCase) recognized as well
  const camelCaseJson = JSON.stringify({
    answer: 'The middle segment discusses topics.',
    citations: [{ segmentId: 'seg-b', startMs: 5000, endMs: 15000 }],
  })
  const parsedCamel = parseAnswerModelOutput(camelCaseJson, sampleTranscript)
  if (!parsedCamel.structured) {
    console.error(`   FAIL: Should accept camelCase segmentId. Error: ${parsedCamel.error}`)
    process.exit(1)
  }
  if (parsedCamel.structured.citations.ranges[0].segmentId !== 'seg-b') {
    console.error(`   FAIL: Expected segmentId "seg-b", got "${parsedCamel.structured.citations.ranges[0].segmentId}"`)
    process.exit(1)
  }
  console.log('   8m. camelCase segmentId accepted: OK')

  // 8n. Structured blocks payload
  const blocksJson = JSON.stringify({
    blocks: [
      { type: 'paragraph', text: 'Summary paragraph.', citations: [{ segment_id: 'seg-a', startMs: 0, endMs: 5000 }] },
      { type: 'quote', text: 'Exact quote.', attribution: 'Host', citations: [{ segment_id: 'seg-b', startMs: 5000, endMs: 15000 }] },
      { type: 'list', items: ['Point one', 'Point two'], citations: [{ segment_id: 'seg-c', startMs: 15000, endMs: 30000 }] },
    ],
  })
  const parsedBlocks = parseAnswerModelOutput(blocksJson, sampleTranscript)
  if (!parsedBlocks.structured || parsedBlocks.structured.blocks.length !== 3) {
    console.error(`   FAIL: Expected 3 blocks, got ${parsedBlocks.structured?.blocks.length ?? 0}`)
    process.exit(1)
  }
  if (parsedBlocks.retryReason) {
    console.error(`   FAIL: Valid blocks should not set retryReason, got ${parsedBlocks.retryReason}`)
    process.exit(1)
  }
  console.log('   8n. Structured blocks payload: OK')

  // 8o. Unknown block type rejected
  const unknownBlockJson = JSON.stringify({
    blocks: [{ type: 'table', text: 'nope', citations: [{ segment_id: 'seg-a', startMs: 0, endMs: 5000 }] }],
  })
  const parsedUnknownBlock = parseAnswerModelOutput(unknownBlockJson, sampleTranscript)
  if (!parsedUnknownBlock.error || parsedUnknownBlock.retryReason !== 'unknown_format') {
    console.error(`   FAIL: Unknown block type should set unknown_format. Got ${parsedUnknownBlock.retryReason}`)
    process.exit(1)
  }
  console.log('   8o. Unknown block type rejected: OK')

  // 8p. Hallucinated segment_id in block citation dropped, block kept
  const badBlockCitJson = JSON.stringify({
    blocks: [
      {
        type: 'paragraph',
        text: 'Still valid.',
        citations: [
          { segment_id: 'seg-unknown', startMs: 0, endMs: 5000 },
          { segment_id: 'seg-a', startMs: 0, endMs: 5000 },
        ],
      },
    ],
  })
  const parsedBadBlockCit = parseAnswerModelOutput(badBlockCitJson, sampleTranscript)
  if (!parsedBadBlockCit.structured || parsedBadBlockCit.structured.blocks.length !== 1) {
    console.error('   FAIL: Block with mixed citations should be kept')
    process.exit(1)
  }
  if (parsedBadBlockCit.structured.citations.ranges.length !== 1 || parsedBadBlockCit.structured.citations.ranges[0].segmentId !== 'seg-a') {
    console.error('   FAIL: Bad block citation should be dropped, valid one kept')
    process.exit(1)
  }
  console.log('   8p. Bad block citation dropped, block kept: OK')

  // 8q. Empty blocks array
  const emptyBlocksJson = JSON.stringify({ blocks: [] })
  const parsedEmptyBlocks = parseAnswerModelOutput(emptyBlocksJson, sampleTranscript)
  if (!parsedEmptyBlocks.error || parsedEmptyBlocks.retryReason !== 'empty_answer') {
    console.error(`   FAIL: Empty blocks should set empty_answer, got ${parsedEmptyBlocks.retryReason}`)
    process.exit(1)
  }
  console.log('   8q. Empty blocks array rejected: OK')

  console.log('\n9. Cleaning up...')
  await deleteMediaProject(projectId)
  await deleteMediaProject(emptyProjectId)
  console.log('   Deleted test projects')

  console.log('\nAll project Q&A checks passed.')
}

check().catch((err) => {
  console.error('Project Q&A check failed:', err)
  process.exit(1)
})