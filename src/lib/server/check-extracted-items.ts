import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { replaceProjectExtractedItems } from '@/db/queries/update-extracted-items'
import type { ReplaceExtractedItemInput } from '@/db/queries/update-extracted-items'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import {
  generateExtractedItems,
  extractJsonStr,
  parseExtractedItemsModelOutput,
  getItemCountRange,
  shouldUseRepresentativeContext,
} from '@/lib/server/generate-extracted-items'
import { buildRepresentativeTranscriptContext } from '@/lib/server/context/build-representative-transcript-context'
import type { SourceCitation } from '@/lib/workbench/types'

async function check() {
  console.log('Testing extracted item generation and replacement\n')

  console.log('1. Creating temp local project...')
  const projectId = `proj-check-${Date.now()}`
  await createMediaProject({
    id: projectId,
    title: 'Extracted Items Check',
    description: 'Temporary project for extracted items check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log(`   Created: ${projectId}`)

  console.log('\n2. Adding transcript segments...')
  const segmentResult = await replaceProjectTranscriptSegments(projectId, [
    { text: 'Welcome to the show about creativity.', startMs: 0, endMs: 3500 },
    { text: 'Today we discuss whether machines can truly be creative.', startMs: 3500, endMs: 8200, speaker: 'Host' },
    { text: 'Some argue that AI is merely recombining existing patterns.', startMs: 8200, endMs: 14000, speaker: 'Host' },
  ])
  console.log(`   Inserted ${segmentResult.insertedCount} segments`)

  console.log('\n3. Testing replaceProjectExtractedItems directly...')
  const citations: SourceCitation = {
    ranges: [
      { segmentId: 'seg-check-01', startMs: 0, endMs: 3500, text: 'Welcome to the show about creativity.' },
    ],
  }
  const replaceResult = await replaceProjectExtractedItems(projectId, [
    { type: 'quote', title: 'Highlighted quote', content: 'Welcome to the show about creativity.', timestamp: 0, citations },
    { type: 'insight', title: 'Key insight', content: 'The episode explores machine creativity.', timestamp: 3500, citations: { ranges: [{ segmentId: 'seg-check-02', startMs: 3500, endMs: 8200 }] } },
  ])
  console.log(`   Inserted ${replaceResult.insertedCount} items`)

  console.log('\n4. Verifying items via getMediaProjectById...')
  const project = await getMediaProjectById(projectId)
  if (!project) {
    console.error('   FAIL: Project not found')
    process.exit(1)
  }
  console.log(`   Extracted items count: ${project.extractedItems.length}`)
  for (const item of project.extractedItems) {
    console.log(`     ${item.type}: "${item.title}" at ${item.timestamp}ms (reviewStatus: ${item.reviewStatus})`)
    if (item.citations.ranges.length > 0) {
      for (const range of item.citations.ranges) {
        console.log(`       citation: ${range.segmentId} ${range.startMs}-${range.endMs}ms`)
      }
    }
  }

  if (project.extractedItems.length !== 2) {
    console.error(`   FAIL: Expected 2 items, got ${project.extractedItems.length}`)
    process.exit(1)
  }
  const item0 = project.extractedItems[0]
  if (item0.type !== 'quote' || item0.reviewStatus !== 'pending') {
    console.error(`   FAIL: First item should be quote/pending, got ${item0.type}/${item0.reviewStatus}`)
    process.exit(1)
  }

  console.log('\n5. Testing validation...')
  try {
    const emptyTitleItem: ReplaceExtractedItemInput = {
      type: 'quote',
      title: '',
      content: 'test',
      timestamp: 0,
      citations: { ranges: [] },
    }
    await replaceProjectExtractedItems(projectId, [emptyTitleItem])
    console.error('   FAIL: Should have rejected empty title')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected empty title: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    const invalidTypeItem = {
      type: 'invalid',
      title: 'Test',
      content: 'test',
      timestamp: 0,
      citations: { ranges: [] },
    } as unknown as ReplaceExtractedItemInput
    await replaceProjectExtractedItems(projectId, [invalidTypeItem])
    console.error('   FAIL: Should have rejected invalid type')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected invalid type: ${err instanceof Error ? err.message : String(err)}`)
  }

  console.log('\n6. Testing generateExtractedItems with mock provider...')
  const generateResult = await generateExtractedItems(projectId)
  if (!generateResult.success) {
    console.error(`   FAIL: ${generateResult.error}`)
    process.exit(1)
  }
  console.log(`   Generated ${generateResult.count} items`)

  const projectAfterGenerate = await getMediaProjectById(projectId)
  if (!projectAfterGenerate) {
    console.error('   FAIL: Project not found after generation')
    process.exit(1)
  }
  console.log(`   Items after generation: ${projectAfterGenerate.extractedItems.length}`)
  for (const item of projectAfterGenerate.extractedItems) {
    console.log(`     ${item.type}: "${item.title}"`)
  }

  if (projectAfterGenerate.extractedItems.length === 0) {
    console.error('   FAIL: Expected at least 1 generated item')
    process.exit(1)
  }

  console.log('\n7. Testing generation with no transcript...')
  const emptyProjectId = `proj-check-empty-${Date.now()}`
  await createMediaProject({
    id: emptyProjectId,
    title: 'Empty Project',
    description: 'No transcript',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  const emptyResult = await generateExtractedItems(emptyProjectId)
  if (emptyResult.success) {
    console.error('   FAIL: Should have rejected project with no transcript')
    process.exit(1)
  }
  console.log(`   Correctly rejected: ${emptyResult.error}`)

  console.log('\n8. Testing empty replacement (clear all items)...')
  const clearResult = await replaceProjectExtractedItems(projectId, [])
  console.log(`   Cleared items, inserted count: ${clearResult.insertedCount}`)

  const projectAfterClear = await getMediaProjectById(projectId)
  if (!projectAfterClear) {
    console.error('   FAIL: Project not found after clear')
    process.exit(1)
  }
  if (projectAfterClear.extractedItems.length !== 0) {
    console.error(`   FAIL: Expected 0 items after clear, got ${projectAfterClear.extractedItems.length}`)
    process.exit(1)
  }
  console.log('   Items cleared successfully')

  console.log('\n9. Testing transaction safety (failed replacement preserves existing items)...')
  await replaceProjectExtractedItems(projectId, [
    { type: 'quote', title: 'Original item', content: 'This should survive.', timestamp: 100, citations: { ranges: [] } },
  ])
  const beforeFail = await getMediaProjectById(projectId)
  console.log(`   Set up ${beforeFail!.extractedItems.length} item(s)`)

  try {
    await replaceProjectExtractedItems(projectId, [
      { type: 'quote', title: 'Valid item', content: 'OK', timestamp: 200, citations: { ranges: [] } },
      { type: 'quote', title: '', content: 'Bad item', timestamp: 300, citations: { ranges: [] } },
    ])
    console.error('   FAIL: Should have rejected empty title in second item')
    process.exit(1)
  } catch (err) {
    console.log(`   Validation error (expected): ${err instanceof Error ? err.message : String(err)}`)
  }

  const afterFail = await getMediaProjectById(projectId)
  if (afterFail!.extractedItems.length !== 1 || afterFail!.extractedItems[0].title !== 'Original item') {
    console.error('   FAIL: Original items should be preserved after failed replacement')
    process.exit(1)
  }
  console.log('   Original items preserved after failed replacement')

  console.log('\n10. Testing parseExtractedItemsModelOutput helpers...')

  const sampleTranscript = [
    { id: 'seg-a', startMs: 0, endMs: 3500, text: 'Hello world.' },
    { id: 'seg-b', startMs: 3500, endMs: 8200, text: 'Second segment.' },
    { id: 'seg-c', startMs: 8200, endMs: 14000, text: 'Third segment.' },
  ]

  // 10a. Canonical { items: [...] } shape
  const canonicalJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Test quote', content: 'Hello', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'Key insight', content: 'An insight', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'key_moment', title: 'Turning point', content: 'Starts with', timestamp: 0, segment_id: 'seg-a' },
    ],
  })
  const parsedCanonical = parseExtractedItemsModelOutput(canonicalJson, sampleTranscript)
  if (parsedCanonical.error && parsedCanonical.items.length === 0) {
    console.error(`   FAIL: Should parse canonical JSON. Error: ${parsedCanonical.error}`)
    process.exit(1)
  }
  if (parsedCanonical.items.length !== 3) {
    console.error(`   FAIL: Expected 3 items from canonical, got ${parsedCanonical.items.length}`)
    process.exit(1)
  }
  console.log('   10a. Canonical { items: [...] } shape: OK')

  // 10b. Legacy top-level array (backward compatible)
  const legacyArray = JSON.stringify([
    { type: 'quote', title: 'Test quote', content: 'Hello', timestamp: 0, segment_id: 'seg-a' },
    { type: 'insight', title: 'Key insight', content: 'An insight', timestamp: 3500, segment_id: 'seg-b' },
    { type: 'key_moment', title: 'Turning point', content: 'Starts with', timestamp: 0, segment_id: 'seg-a' },
  ])
  const parsedLegacy = parseExtractedItemsModelOutput(legacyArray, sampleTranscript)
  if (parsedLegacy.error && parsedLegacy.items.length === 0) {
    console.error(`   FAIL: Should parse legacy array. Error: ${parsedLegacy.error}`)
    process.exit(1)
  }
  if (parsedLegacy.items.length !== 3) {
    console.error(`   FAIL: Expected 3 items from legacy array, got ${parsedLegacy.items.length}`)
    process.exit(1)
  }
  console.log('   10b. Legacy top-level array: OK')

  // 10c. Single object (should be rejected with retryReason)
  const singleObject = JSON.stringify({ type: 'quote', title: 'Test', content: 'Hello', timestamp: 0, segment_id: 'seg-a' })
  const parsedSingle = parseExtractedItemsModelOutput(singleObject, sampleTranscript)
  if (!parsedSingle.error) {
    console.error('   FAIL: Should reject single object')
    process.exit(1)
  }
  if (parsedSingle.retryReason !== 'single_object') {
    console.error(`   FAIL: retryReason should be "single_object", got "${parsedSingle.retryReason}"`)
    process.exit(1)
  }
  console.log('   10c. Single object rejection: OK')

  // 10d. JSON in markdown code fence
  const fencedJson = '```json\n' + JSON.stringify({
    items: [
      { type: 'key_moment', title: 'Key moment 1', content: 'Opening', timestamp: 0, segment_id: 'seg-a' },
      { type: 'quote', title: 'A quote', content: 'Quote here', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'insight', title: 'Main idea', content: 'The idea', timestamp: 8200, segment_id: 'seg-c' },
    ],
  }) + '\n```'
  const extractedFenced = extractJsonStr(fencedJson)
  if (!extractedFenced) {
    console.error('   FAIL: Should extract JSON from code fence')
    process.exit(1)
  }
  const parsedFenced = parseExtractedItemsModelOutput(fencedJson, sampleTranscript)
  if (parsedFenced.error && parsedFenced.items.length === 0) {
    console.error(`   FAIL: Should parse fenced JSON. Error: ${parsedFenced.error}`)
    process.exit(1)
  }
  console.log('   10d. JSON in markdown code fence: OK')

  // 10e. Prose before/after JSON
  const proseWrapped = 'Here are the extracted items:\n' + JSON.stringify({
    items: [
      { type: 'quote', title: 'Quote1', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'Insight1', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'key_moment', title: 'KM1', content: 'C3', timestamp: 8200, segment_id: 'seg-c' },
    ],
  }) + '\nThat is all.'
  const parsedProse = parseExtractedItemsModelOutput(proseWrapped, sampleTranscript)
  if (parsedProse.error && parsedProse.items.length === 0) {
    console.error(`   FAIL: Should parse prose-wrapped JSON. Error: ${parsedProse.error}`)
    process.exit(1)
  }
  if (parsedProse.items.length !== 3) {
    console.error(`   FAIL: Expected 3 items from prose-wrapped, got ${parsedProse.items.length}`)
    process.exit(1)
  }
  console.log('   10e. Prose before/after JSON: OK')

  // 10f. Unbalanced JSON (extractJsonStr cannot extract)
  const trulyMalformed = 'Here is the result:\n{"items": [{"type": "quote"'
  const parsedTrulyMalformed = parseExtractedItemsModelOutput(trulyMalformed, sampleTranscript)
  if (!parsedTrulyMalformed.error) {
    console.error('   FAIL: Should return error for unbalanced JSON')
    process.exit(1)
  }
  console.log(`   10f. Unbalanced JSON: OK (retryReason: ${parsedTrulyMalformed.retryReason})`)

  // 10f2. Broken JSON in code fence (extractJsonStr finds it, JSON.parse fails)
  const extractableButInvalid = '```json\n{broken json here}\n```'
  const parsedBroken = parseExtractedItemsModelOutput(extractableButInvalid, sampleTranscript)
  if (!parsedBroken.error) {
    console.error('   FAIL: Should return error for broken JSON in code fence')
    process.exit(1)
  }
  console.log(`   10f2. Broken JSON in code fence: OK (retryReason: ${parsedBroken.retryReason})`)

  // 10g. Too few items (1 of 3)
  const tooFewJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Only one', content: 'C', timestamp: 0, segment_id: 'seg-a' },
    ],
  })
  const parsedFew = parseExtractedItemsModelOutput(tooFewJson, sampleTranscript)
  if (!parsedFew.error) {
    console.error('   FAIL: Should warn about too few items')
    process.exit(1)
  }
  if (parsedFew.retryReason !== 'wrong_count') {
    console.error(`   FAIL: retryReason should be "wrong_count", got "${parsedFew.retryReason}"`)
    process.exit(1)
  }
  // It still returns items, just with error+retryReason
  if (parsedFew.items.length !== 1) {
    console.error(`   FAIL: Should still return the 1 valid item, got ${parsedFew.items.length}`)
    process.exit(1)
  }
  console.log('   10g. Too few items (1 of 3): OK (returns items + retryReason)')

  // 10h. Too many items (5, should be truncated to 3)
  const tooManyJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Q1', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'I1', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'key_moment', title: 'KM1', content: 'C3', timestamp: 8200, segment_id: 'seg-c' },
      { type: 'quote', title: 'Q2', content: 'C4', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'I2', content: 'C5', timestamp: 3500, segment_id: 'seg-b' },
    ],
  })
  const parsedMany = parseExtractedItemsModelOutput(tooManyJson, sampleTranscript)
  if (parsedMany.error && parsedMany.items.length === 0) {
    console.error(`   FAIL: Should accept too many items (truncating). Error: ${parsedMany.error}`)
    process.exit(1)
  }
  if (parsedMany.items.length !== 3) {
    console.error(`   FAIL: Should truncate to 3 items, got ${parsedMany.items.length}`)
    process.exit(1)
  }
  console.log('   10h. Too many items (truncated to 3): OK')

  // 10i. Missing required fields (no title, no content)
  const missingFields = JSON.stringify({
    items: [
      { type: 'quote', content: 'Has content', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'Has title', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'key_moment', title: 'KM', content: 'OK', timestamp: 8200, segment_id: 'seg-c' },
    ],
  })
  const parsedMissing = parseExtractedItemsModelOutput(missingFields, sampleTranscript)
  // Items without title or content are skipped; only key_moment survives
  if (parsedMissing.error && parsedMissing.items.length === 0) {
    console.error(`   FAIL: Should still parse items with missing fields. Error: ${parsedMissing.error}`)
    process.exit(1)
  }
  if (parsedMissing.items.length > 1) {
    console.error(`   FAIL: Should only have 1 valid item (key_moment), got ${parsedMissing.items.length}`)
    process.exit(1)
  }
  console.log('   10i. Missing fields (skipped invalid items): OK')

  // 10j. Unknown segment_id
  const unknownSegJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Bad seg', content: 'Test', timestamp: 0, segment_id: 'seg-unknown' },
    ],
  })
  const parsedUnknown = parseExtractedItemsModelOutput(unknownSegJson, sampleTranscript)
  if (!parsedUnknown.error) {
    console.error('   FAIL: Should return error when all items have unknown segment_id')
    process.exit(1)
  }
  if (!parsedUnknown.error.includes('unknown segment_id')) {
    console.error(`   FAIL: Error should mention unknown segment_id. Got: ${parsedUnknown.error}`)
    process.exit(1)
  }
  console.log('   10j. Unknown segment_id rejection: OK')

  // 10k. Empty content (no JSON at all)
  const emptyContent = ''
  const parsedEmpty = parseExtractedItemsModelOutput(emptyContent, sampleTranscript)
  if (!parsedEmpty.error) {
    console.error('   FAIL: Should return error for empty content')
    process.exit(1)
  }
  console.log('   10k. Empty content: OK')

  // 10l. Plain text (no JSON)
  const plainText = 'This is just text, no JSON at all.'
  const parsedPlainText = parseExtractedItemsModelOutput(plainText, sampleTranscript)
  if (!parsedPlainText.error) {
    console.error('   FAIL: Should return error for plain text')
    process.exit(1)
  }
  if (parsedPlainText.retryReason !== 'unknown_format') {
    console.error(`   FAIL: retryReason should be "unknown_format", got "${parsedPlainText.retryReason}"`)
    process.exit(1)
  }
  console.log('   10l. Plain text (no JSON): OK')

  // 10m. Mixed valid and invalid items
  const mixedJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Good', content: 'OK', timestamp: 0, segment_id: 'seg-a' },
      { type: 'badtype', title: 'Bad', content: 'Nope', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'insight', title: 'Also Good', content: 'Fine', timestamp: 8200, segment_id: 'seg-c' },
    ],
  })
  const parsedMixed = parseExtractedItemsModelOutput(mixedJson, sampleTranscript)
  if (parsedMixed.error && parsedMixed.items.length === 0) {
    console.error(`   FAIL: Should keep valid items. Error: ${parsedMixed.error}`)
    process.exit(1)
  }
  if (parsedMixed.items.length !== 2) {
    console.error(`   FAIL: Expected 2 valid items from 3 (1 invalid type). Got ${parsedMixed.items.length}`)
    process.exit(1)
  }
  console.log('   10m. Mixed valid/invalid items: OK')

  // 10n. Canonical shape inside markdown fence
  const fencedCanonical = '```json\n' + JSON.stringify({
    items: [
      { type: 'quote', title: 'Q', content: 'C', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'I', content: 'I2', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'key_moment', title: 'KM', content: 'C3', timestamp: 8200, segment_id: 'seg-c' },
    ],
  }) + '\n```'
  const parsedFencedCanonical = parseExtractedItemsModelOutput(fencedCanonical, sampleTranscript)
  if (parsedFencedCanonical.error && parsedFencedCanonical.items.length === 0) {
    console.error(`   FAIL: Should parse canonical JSON in fence. Error: ${parsedFencedCanonical.error}`)
    process.exit(1)
  }
  if (parsedFencedCanonical.items.length !== 3) {
    console.error(`   FAIL: Expected 3 items from fenced canonical, got ${parsedFencedCanonical.items.length}`)
    process.exit(1)
  }
  console.log('   10n. Canonical { items } inside markdown fence: OK')

  // 10o. Type coverage: valid mix quote/insight/key_moment passes
  const validMixJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'A quote', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'An insight', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'key_moment', title: 'A moment', content: 'C3', timestamp: 8200, segment_id: 'seg-c' },
    ],
  })
  const parsedValidMix = parseExtractedItemsModelOutput(validMixJson, sampleTranscript)
  if (parsedValidMix.error && parsedValidMix.items.length === 0) {
    console.error(`   FAIL: Valid type mix should pass. Error: ${parsedValidMix.error}`)
    process.exit(1)
  }
  if (parsedValidMix.items.length !== 3) {
    console.error(`   FAIL: Expected 3 items for valid mix, got ${parsedValidMix.items.length}`)
    process.exit(1)
  }
  console.log('   10o. Valid type mix (quote/insight/key_moment): OK')

  // 10p. Type coverage: quote/quote/quote fails
  const allQuoteJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Q1', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'quote', title: 'Q2', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'quote', title: 'Q3', content: 'C3', timestamp: 8200, segment_id: 'seg-c' },
    ],
  })
  const parsedAllQuote = parseExtractedItemsModelOutput(allQuoteJson, sampleTranscript)
  if (!parsedAllQuote.error) {
    console.error('   FAIL: All-quote mix should fail type coverage')
    process.exit(1)
  }
  if (!parsedAllQuote.error.includes('missing') || !parsedAllQuote.error.includes('duplicated')) {
    console.error(`   FAIL: Error should mention missing and duplicated types. Got: ${parsedAllQuote.error}`)
    process.exit(1)
  }
  if (parsedAllQuote.retryReason !== 'wrong_count') {
    console.error(`   FAIL: retryReason should be "wrong_count", got "${parsedAllQuote.retryReason}"`)
    process.exit(1)
  }
  console.log('   10p. All-quote mix rejected: OK')

  // 10q. Type coverage: quote/insight/insight fails (missing key_moment)
  const duplicateInsightJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Q1', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'I1', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
      { type: 'insight', title: 'I2', content: 'C3', timestamp: 8200, segment_id: 'seg-c' },
    ],
  })
  const parsedDupInsight = parseExtractedItemsModelOutput(duplicateInsightJson, sampleTranscript)
  if (!parsedDupInsight.error) {
    console.error('   FAIL: quote/insight/insight mix should fail type coverage')
    process.exit(1)
  }
  if (!parsedDupInsight.error.includes('missing') || !parsedDupInsight.error.includes('key_moment')) {
    console.error(`   FAIL: Error should mention missing key_moment and duplicated insight. Got: ${parsedDupInsight.error}`)
    process.exit(1)
  }
  console.log('   10q. Duplicate insight type rejected: OK')

  // 10r. Type coverage: missing key_moment
  const missingKeyMomentJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Q1', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'insight', title: 'I1', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
    ],
  })
  const parsedMissingKeyMoment = parseExtractedItemsModelOutput(missingKeyMomentJson, sampleTranscript)
  if (!parsedMissingKeyMoment.error) {
    console.error('   FAIL: Missing key_moment should fail type coverage')
    process.exit(1)
  }
  if (!parsedMissingKeyMoment.error.includes('missing') || !parsedMissingKeyMoment.error.includes('key_moment')) {
    console.error(`   FAIL: Error should mention missing key_moment. Got: ${parsedMissingKeyMoment.error}`)
    process.exit(1)
  }
  console.log('   10r. Missing key_moment rejected: OK')

  // 10s. Type coverage: missing quote
  const missingQuoteJson = JSON.stringify({
    items: [
      { type: 'insight', title: 'I1', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'key_moment', title: 'KM1', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
    ],
  })
  const parsedMissingQuote = parseExtractedItemsModelOutput(missingQuoteJson, sampleTranscript)
  if (!parsedMissingQuote.error) {
    console.error('   FAIL: Missing quote should fail type coverage')
    process.exit(1)
  }
  if (!parsedMissingQuote.error.includes('missing') || !parsedMissingQuote.error.includes('quote')) {
    console.error(`   FAIL: Error should mention missing quote. Got: ${parsedMissingQuote.error}`)
    process.exit(1)
  }
  console.log('   10s. Missing quote rejected: OK')

  // 10t. Type coverage: missing insight
  const missingInsightJson = JSON.stringify({
    items: [
      { type: 'quote', title: 'Q1', content: 'C1', timestamp: 0, segment_id: 'seg-a' },
      { type: 'key_moment', title: 'KM1', content: 'C2', timestamp: 3500, segment_id: 'seg-b' },
    ],
  })
  const parsedMissingInsight = parseExtractedItemsModelOutput(missingInsightJson, sampleTranscript)
  if (!parsedMissingInsight.error) {
    console.error('   FAIL: Missing insight should fail type coverage')
    process.exit(1)
  }
  if (!parsedMissingInsight.error.includes('missing') || !parsedMissingInsight.error.includes('insight')) {
    console.error(`   FAIL: Error should mention missing insight. Got: ${parsedMissingInsight.error}`)
    process.exit(1)
  }
  console.log('   10t. Missing insight rejected: OK')

  console.log('\n11. Testing representative context and duration-aware item counts...')

  const shortRange = getItemCountRange(sampleTranscript)
  if (shortRange.min !== 3 || shortRange.max !== 3) {
    console.error(`   FAIL: short transcript should map to exactly 3 items, got ${shortRange.min}-${shortRange.max}`)
    process.exit(1)
  }
  console.log('   11a. Short transcript item count range (3): OK')

  const mediumTranscript = Array.from({ length: 20 }, (_, i) => ({
    id: `seg-med-${i}`,
    startMs: i * 60000,
    endMs: (i + 1) * 60000,
    text: `Medium transcript segment ${i}`,
  }))
  const mediumRange = getItemCountRange(mediumTranscript)
  if (mediumRange.min < 5 || mediumRange.max > 8) {
    console.error(`   FAIL: medium transcript should map to 5-8 items, got ${mediumRange.min}-${mediumRange.max}`)
    process.exit(1)
  }
  console.log('   11b. Medium transcript item count range (5-8): OK')

  const longTranscript = Array.from({ length: 240 }, (_, i) => ({
    id: `seg-long-${i}`,
    startMs: i * 15000,
    endMs: (i + 1) * 15000,
    text: `Long transcript segment ${i}`,
  }))
  const longRange = getItemCountRange(longTranscript)
  if (longRange.min < 8 || longRange.max > 12) {
    console.error(`   FAIL: long transcript should map to 8-12 items, got ${longRange.min}-${longRange.max}`)
    process.exit(1)
  }
  console.log('   11c. Long transcript item count range (8-12): OK')

  if (!shouldUseRepresentativeContext(longTranscript)) {
    console.error('   FAIL: long transcript should use representative context')
    process.exit(1)
  }

  const rep = buildRepresentativeTranscriptContext(longTranscript, { maxSegments: 24 })
  if (rep.segments.length > 24) {
    console.error(`   FAIL: representative context exceeded max segment bound: ${rep.segments.length}`)
    process.exit(1)
  }
  if (rep.segments[0].id !== longTranscript[0].id) {
    console.error('   FAIL: representative context should include first segment')
    process.exit(1)
  }
  if (rep.segments[rep.segments.length - 1].id !== longTranscript[longTranscript.length - 1].id) {
    console.error('   FAIL: representative context should include last segment')
    process.exit(1)
  }
  const hasTailContext = rep.segments.some((s) => s.startMs >= longTranscript[Math.floor(longTranscript.length * 0.8)].startMs)
  if (!hasTailContext) {
    console.error('   FAIL: representative context should include tail segments (not only first 80)')
    process.exit(1)
  }
  console.log('   11d. Representative context includes timeline tail (not first-80 only): OK')

  console.log('\n12. Cleaning up...')
  await deleteMediaProject(projectId)
  await deleteMediaProject(emptyProjectId)
  console.log('   Deleted test projects')

  console.log('\nAll extracted items checks passed.')
}

check().catch((err) => {
  console.error('Extracted items check failed:', err)
  process.exit(1)
})
