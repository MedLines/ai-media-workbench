import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { replaceProjectExtractedItems } from '@/db/queries/update-extracted-items'
import type { ReplaceExtractedItemInput } from '@/db/queries/update-extracted-items'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { generateExtractedItems, extractJsonArray, parseModelItems } from '@/lib/server/generate-extracted-items'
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

  console.log('\n10. Testing JSON extraction helpers...')

  const sampleTranscript = [
    { id: 'seg-a', startMs: 0, endMs: 3500, text: 'Hello world.' },
    { id: 'seg-b', startMs: 3500, endMs: 8200, text: 'Second segment.' },
    { id: 'seg-c', startMs: 8200, endMs: 14000, text: 'Third segment.' },
  ]

  // 10a. Valid pure JSON array
  const validJson = '[{"type":"quote","title":"Test quote","content":"Hello","timestamp":0,"segment_id":"seg-a"}]'
  const extracted = extractJsonArray(validJson)
  if (extracted !== validJson) {
    console.error(`   FAIL: extractJsonArray should return the array string. Got: ${extracted}`)
    process.exit(1)
  }
  console.log('   10a. Valid pure JSON array: OK')

  const parsedValid = parseModelItems(validJson, sampleTranscript)
  if ('error' in parsedValid) {
    console.error(`   FAIL: Should parse valid JSON. Error: ${parsedValid.error}`)
    process.exit(1)
  }
  if (parsedValid.items.length !== 1) {
    console.error(`   FAIL: Expected 1 item, got ${parsedValid.items.length}`)
    process.exit(1)
  }
  if (parsedValid.items[0].type !== 'quote') {
    console.error(`   FAIL: Expected type "quote", got "${parsedValid.items[0].type}"`)
    process.exit(1)
  }
  console.log('   10a. parseModelItems valid JSON: OK')

  // 10b. JSON array wrapped in extra text
  const wrappedJson = 'Here are the items:\n[{"type":"insight","title":"Insight","content":"Testing","timestamp":3500,"segment_id":"seg-b"}]\nDone.'
  const extractedWrapped = extractJsonArray(wrappedJson)
  if (!extractedWrapped || !extractedWrapped.startsWith('[')) {
    console.error(`   FAIL: Should extract array from wrapped text. Got: ${extractedWrapped}`)
    process.exit(1)
  }
  const parsedWrapped = parseModelItems(wrappedJson, sampleTranscript)
  if ('error' in parsedWrapped) {
    console.error(`   FAIL: Should parse wrapped JSON. Error: ${parsedWrapped.error}`)
    process.exit(1)
  }
  if (parsedWrapped.items.length !== 1) {
    console.error(`   FAIL: Expected 1 item from wrapped JSON, got ${parsedWrapped.items.length}`)
    process.exit(1)
  }
  console.log('   10b. JSON wrapped in extra text: OK')

  // 10c. JSON array in markdown code fence
  const fencedJson = '```json\n[{"type":"chapter","title":"Chapter 1","content":"Opening","timestamp":0,"segment_id":"seg-a"}]\n```'
  const extractedFenced = extractJsonArray(fencedJson)
  if (!extractedFenced || !extractedFenced.startsWith('[')) {
    console.error(`   FAIL: Should extract array from code fence. Got: ${extractedFenced}`)
    process.exit(1)
  }
  const parsedFenced = parseModelItems(fencedJson, sampleTranscript)
  if ('error' in parsedFenced) {
    console.error(`   FAIL: Should parse fenced JSON. Error: ${parsedFenced.error}`)
    process.exit(1)
  }
  console.log('   10c. JSON in markdown code fence: OK')

  // 10d. Invalid JSON
  const invalidJson = 'this is not json at all'
  const extractedInvalid = extractJsonArray(invalidJson)
  if (extractedInvalid !== null) {
    console.error(`   FAIL: Should return null for text without array. Got: ${extractedInvalid}`)
    process.exit(1)
  }
  const parsedInvalid = parseModelItems(invalidJson, sampleTranscript)
  if (!('error' in parsedInvalid)) {
    console.error('   FAIL: Should return error for invalid JSON')
    process.exit(1)
  }
  console.log(`   10d. Invalid JSON: OK (error: ${parsedInvalid.error.substring(0, 60)}...)`)

  // 10e. Empty content with no array
  const emptyContent = ''
  const parsedEmpty = parseModelItems(emptyContent, sampleTranscript)
  if (!('error' in parsedEmpty)) {
    console.error('   FAIL: Should return error for empty content')
    process.exit(1)
  }
  console.log(`   10e. Empty content: OK (error: ${parsedEmpty.error.substring(0, 60)}...)`)

  // 10f. Items with unknown segment_id are skipped
  const unknownSegJson = '[{"type":"quote","title":"Bad seg","content":"Test","timestamp":0,"segment_id":"seg-unknown"}]'
  const parsedUnknown = parseModelItems(unknownSegJson, sampleTranscript)
  if (!('error' in parsedUnknown)) {
    console.error('   FAIL: Should return error when all items have unknown segment_id')
    process.exit(1)
  }
  if (!parsedUnknown.error.includes('unknown segment_id')) {
    console.error(`   FAIL: Error should mention unknown segment_id. Got: ${parsedUnknown.error}`)
    process.exit(1)
  }
  console.log('   10f. Unknown segment_id rejection: OK')

  // 10g. Mixed valid and invalid items (invalid are skipped, valid kept)
  const mixedJson = JSON.stringify([
    { type: 'quote', title: 'Good', content: 'OK', timestamp: 0, segment_id: 'seg-a' },
    { type: 'badtype', title: 'Bad', content: 'Nope', timestamp: 3500, segment_id: 'seg-b' },
    { type: 'insight', title: 'Also Good', content: 'Fine', timestamp: 8200, segment_id: 'seg-c' },
  ])
  const parsedMixed = parseModelItems(mixedJson, sampleTranscript)
  if ('error' in parsedMixed) {
    console.error(`   FAIL: Should keep valid items. Error: ${parsedMixed.error}`)
    process.exit(1)
  }
  if (parsedMixed.items.length !== 2) {
    console.error(`   FAIL: Expected 2 valid items from 3 (1 invalid type). Got ${parsedMixed.items.length}`)
    process.exit(1)
  }
  console.log('   10g. Mixed valid/invalid items: OK')

  console.log('\n11. Cleaning up...')
  await deleteMediaProject(projectId)
  await deleteMediaProject(emptyProjectId)
  console.log('   Deleted test projects')

  console.log('\nAll extracted items checks passed.')
}

check().catch((err) => {
  console.error('Extracted items check failed:', err)
  process.exit(1)
})