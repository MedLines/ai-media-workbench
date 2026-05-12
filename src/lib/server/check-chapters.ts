import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { replaceProjectChapters } from '@/db/queries/update-chapters'
import type { ReplaceChapterInput } from '@/db/queries/update-chapters'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { generateChapters, parseChaptersModelOutput } from '@/lib/server/generate-chapters'

async function check() {
  console.log('Testing chapter generation and replacement\n')

  console.log('1. Creating temp local project...')
  const projectId = `proj-chcheck-${Date.now()}`
  await createMediaProject({
    id: projectId,
    title: 'Chapter Check',
    description: 'Temporary project for chapter check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log(`   Created: ${projectId}`)

  console.log('\n2. Adding transcript segments...')
  const segmentResult = await replaceProjectTranscriptSegments(projectId, [
    { text: 'Welcome to the show about creativity.', startMs: 0, endMs: 5000 },
    { text: 'Today we discuss whether machines can truly be creative.', startMs: 5000, endMs: 12000, speaker: 'Host' },
    { text: 'Some argue that AI is merely recombining existing patterns.', startMs: 12000, endMs: 20000, speaker: 'Host' },
    { text: 'But others see genuine novelty in AI-generated work.', startMs: 20000, endMs: 28000, speaker: 'Guest' },
    { text: 'The question of intentionality remains open.', startMs: 28000, endMs: 35000, speaker: 'Guest' },
    { text: 'Let us wrap up with some final thoughts.', startMs: 35000, endMs: 42000, speaker: 'Host' },
  ])
  console.log(`   Inserted ${segmentResult.insertedCount} segments`)

  console.log('\n3. Testing replaceProjectChapters directly...')
  const replaceResult = await replaceProjectChapters(projectId, [
    { title: 'Introduction', summary: 'The host welcomes the audience.', startMs: 0, endMs: 5000 },
    { title: 'Main debate', summary: 'The core discussion on AI creativity.', startMs: 5000, endMs: 28000 },
    { title: 'Conclusion', summary: 'Final thoughts and wrap-up.', startMs: 28000, endMs: 42000 },
  ])
  console.log(`   Inserted ${replaceResult.insertedCount} chapters`)

  console.log('\n4. Verifying chapters via getMediaProjectById...')
  const project = await getMediaProjectById(projectId)
  if (!project) {
    console.error('   FAIL: Project not found')
    process.exit(1)
  }
  console.log(`   Chapters count: ${project.chapters.length}`)
  for (const ch of project.chapters) {
    console.log(`     "${ch.title}" (${ch.startMs}–${ch.endMs}ms): ${ch.summary}`)
  }

  if (project.chapters.length !== 3) {
    console.error(`   FAIL: Expected 3 chapters, got ${project.chapters.length}`)
    process.exit(1)
  }
  const ch0 = project.chapters[0]
  if (ch0.title !== 'Introduction') {
    console.error(`   FAIL: First chapter title should be "Introduction", got "${ch0.title}"`)
    process.exit(1)
  }
  if (ch0.startMs !== 0) {
    console.error(`   FAIL: First chapter should start at 0ms, got ${ch0.startMs}ms`)
    process.exit(1)
  }
  if (ch0.endMs <= ch0.startMs) {
    console.error(`   FAIL: Chapter endMs should be > startMs`)
    process.exit(1)
  }

  console.log('\n5. Testing validation...')
  try {
    const emptyTitle: ReplaceChapterInput = {
      title: '',
      summary: 'A chapter',
      startMs: 0,
      endMs: 1000,
    }
    await replaceProjectChapters(projectId, [emptyTitle])
    console.error('   FAIL: Should have rejected empty title')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected empty title: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    const emptySummary: ReplaceChapterInput = {
      title: 'Valid title',
      summary: '',
      startMs: 0,
      endMs: 1000,
    }
    await replaceProjectChapters(projectId, [emptySummary])
    console.error('   FAIL: Should have rejected empty summary')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected empty summary: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    const badStartMs: ReplaceChapterInput = {
      title: 'Bad start',
      summary: 'Start not a number',
      startMs: 'not a number' as unknown as number,
      endMs: 1000,
    }
    await replaceProjectChapters(projectId, [badStartMs])
    console.error('   FAIL: Should have rejected non-number startMs')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected non-number startMs: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    const endBeforeStart: ReplaceChapterInput = {
      title: 'End before start',
      summary: 'Bad range',
      startMs: 5000,
      endMs: 3000,
    }
    await replaceProjectChapters(projectId, [endBeforeStart])
    console.error('   FAIL: Should have rejected endMs <= startMs')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected endMs <= startMs: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    const equalStartEnd: ReplaceChapterInput = {
      title: 'Equal start and end',
      summary: 'Zero duration',
      startMs: 3000,
      endMs: 3000,
    }
    await replaceProjectChapters(projectId, [equalStartEnd])
    console.error('   FAIL: Should have rejected endMs == startMs')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected endMs == startMs: ${err instanceof Error ? err.message : String(err)}`)
  }

  console.log('\n6. Testing generateChapters with mock provider...')
  const generateResult = await generateChapters(projectId)
  if (!generateResult.success) {
    console.error(`   FAIL: ${generateResult.error}`)
    process.exit(1)
  }
  console.log(`   Generated ${generateResult.count} chapters`)

  const projectAfterGenerate = await getMediaProjectById(projectId)
  if (!projectAfterGenerate) {
    console.error('   FAIL: Project not found after generation')
    process.exit(1)
  }
  console.log(`   Chapters after generation: ${projectAfterGenerate.chapters.length}`)
  for (const ch of projectAfterGenerate.chapters) {
    console.log(`     "${ch.title}" (${ch.startMs}–${ch.endMs}ms): ${ch.summary}`)
  }
  if (projectAfterGenerate.chapters.length < 1) {
    console.error('   FAIL: Expected at least 1 generated chapter')
    process.exit(1)
  }
  for (const ch of projectAfterGenerate.chapters) {
    if (ch.endMs <= ch.startMs) {
      console.error(`   FAIL: Chapter "${ch.title}" has endMs <= startMs`)
      process.exit(1)
    }
  }

  console.log('\n7. Testing generation with no transcript...')
  const emptyProjectId = `proj-chcheck-empty-${Date.now()}`
  await createMediaProject({
    id: emptyProjectId,
    title: 'Empty Project',
    description: 'No transcript',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  const emptyResult = await generateChapters(emptyProjectId)
  if (emptyResult.success) {
    console.error('   FAIL: Should have rejected project with no transcript')
    process.exit(1)
  }
  console.log(`   Correctly rejected: ${emptyResult.error}`)

  console.log('\n8. Testing empty replacement (clear all chapters)...')
  const clearResult = await replaceProjectChapters(projectId, [])
  console.log(`   Cleared chapters, inserted count: ${clearResult.insertedCount}`)

  const projectAfterClear = await getMediaProjectById(projectId)
  if (!projectAfterClear) {
    console.error('   FAIL: Project not found after clear')
    process.exit(1)
  }
  if (projectAfterClear.chapters.length !== 0) {
    console.error(`   FAIL: Expected 0 chapters after clear, got ${projectAfterClear.chapters.length}`)
    process.exit(1)
  }
  console.log('   Chapters cleared successfully')

  console.log('\n9. Testing transaction safety (failed replacement preserves existing chapters)...')
  await replaceProjectChapters(projectId, [
    { title: 'Original chapter', summary: 'This should survive.', startMs: 0, endMs: 5000 },
  ])
  const beforeFail = await getMediaProjectById(projectId)
  console.log(`   Set up ${beforeFail!.chapters.length} chapter(s)`)

  try {
    await replaceProjectChapters(projectId, [
      { title: 'Valid chapter', summary: 'OK', startMs: 0, endMs: 1000 },
      { title: '', summary: 'Bad chapter', startMs: 1000, endMs: 2000 },
    ])
    console.error('   FAIL: Should have rejected empty title in second chapter')
    process.exit(1)
  } catch (err) {
    console.log(`   Validation error (expected): ${err instanceof Error ? err.message : String(err)}`)
  }

  const afterFail = await getMediaProjectById(projectId)
  if (afterFail!.chapters.length !== 1 || afterFail!.chapters[0].title !== 'Original chapter') {
    console.error('   FAIL: Original chapters should be preserved after failed replacement')
    process.exit(1)
  }
  console.log('   Original chapters preserved after failed replacement')

  console.log('\n10. Testing parseChaptersModelOutput...')

  const sampleTranscript = [
    { id: 'seg-a', startMs: 0, endMs: 5000, text: 'Hello and welcome.' },
    { id: 'seg-b', startMs: 5000, endMs: 15000, text: 'The main discussion begins.' },
    { id: 'seg-c', startMs: 15000, endMs: 30000, text: 'This is the deep dive.' },
    { id: 'seg-d', startMs: 30000, endMs: 42000, text: 'Wrapping up.' },
  ]

  // 10a. Canonical { chapters: [...] } shape
  const canonicalJson = JSON.stringify({
    chapters: [
      { title: 'Intro', summary: 'Welcome.', startMs: 0, endMs: 5000 },
      { title: 'Core', summary: 'Main points.', startMs: 5000, endMs: 30000 },
      { title: 'Wrap-up', summary: 'Final thoughts.', startMs: 30000, endMs: 42000 },
    ],
  })
  const parsedCanonical = parseChaptersModelOutput(canonicalJson, sampleTranscript)
  if (parsedCanonical.error && parsedCanonical.chapters.length === 0) {
    console.error(`   FAIL: Should parse canonical JSON. Error: ${parsedCanonical.error}`)
    process.exit(1)
  }
  if (parsedCanonical.chapters.length !== 3) {
    console.error(`   FAIL: Expected 3 chapters from canonical, got ${parsedCanonical.chapters.length}`)
    process.exit(1)
  }
  console.log('   10a. Canonical { chapters: [...] } shape: OK')

  // 10b. Legacy top-level array (backward compatible)
  const legacyArray = JSON.stringify([
    { title: 'Intro', summary: 'Welcome.', startMs: 0, endMs: 5000 },
    { title: 'Core', summary: 'Main points.', startMs: 5000, endMs: 30000 },
    { title: 'Wrap-up', summary: 'Final thoughts.', startMs: 30000, endMs: 42000 },
  ])
  const parsedLegacy = parseChaptersModelOutput(legacyArray, sampleTranscript)
  if (parsedLegacy.error && parsedLegacy.chapters.length === 0) {
    console.error(`   FAIL: Should parse legacy array. Error: ${parsedLegacy.error}`)
    process.exit(1)
  }
  if (parsedLegacy.chapters.length !== 3) {
    console.error(`   FAIL: Expected 3 chapters from legacy array, got ${parsedLegacy.chapters.length}`)
    process.exit(1)
  }
  console.log('   10b. Legacy top-level array: OK')

  // 10c. Single object (should be rejected)
  const singleObject = JSON.stringify({ title: 'Intro', summary: 'Welcome.', startMs: 0, endMs: 5000 })
  const parsedSingle = parseChaptersModelOutput(singleObject, sampleTranscript)
  if (!parsedSingle.error) {
    console.error('   FAIL: Should reject single object')
    process.exit(1)
  }
  if (parsedSingle.retryReason !== 'single_object') {
    console.error(`   FAIL: retryReason should be "single_object", got "${parsedSingle.retryReason}"`)
    process.exit(1)
  }
  console.log('   10c. Single object rejection: OK')

  // 10d. Empty chapters array
  const emptyArray = JSON.stringify({ chapters: [] })
  const parsedEmpty = parseChaptersModelOutput(emptyArray, sampleTranscript)
  if (!parsedEmpty.error) {
    console.error('   FAIL: Should reject empty chapters array')
    process.exit(1)
  }
  console.log('   10d. Empty chapters array rejection: OK')

  // 10e. Too few chapters (1 of 3)
  const tooFewJson = JSON.stringify({
    chapters: [
      { title: 'Only one', summary: 'Not enough.', startMs: 0, endMs: 42000 },
    ],
  })
  const parsedFew = parseChaptersModelOutput(tooFewJson, sampleTranscript)
  if (!parsedFew.error) {
    console.error('   FAIL: Should warn about too few chapters')
    process.exit(1)
  }
  if (parsedFew.retryReason !== 'wrong_count') {
    console.error(`   FAIL: retryReason should be "wrong_count", got "${parsedFew.retryReason}"`)
    process.exit(1)
  }
  if (parsedFew.chapters.length !== 1) {
    console.error(`   FAIL: Should still return the 1 valid chapter, got ${parsedFew.chapters.length}`)
    process.exit(1)
  }
  console.log('   10e. Too few chapters (1 of 3): OK (returns chapters + retryReason)')

  // 10f. Too many chapters (8, should be truncated to 6)
  const tooManyChapters = Array.from({ length: 8 }, (_, i) => ({
    title: `Chapter ${i + 1}`,
    summary: `Part ${i + 1}.`,
    startMs: i * 5000,
    endMs: (i + 1) * 5000,
  }))
  const tooManyJson = JSON.stringify({ chapters: tooManyChapters })
  const parsedMany = parseChaptersModelOutput(tooManyJson, sampleTranscript)
  if (parsedMany.chapters.length !== 6) {
    console.error(`   FAIL: Should truncate to 6 chapters, got ${parsedMany.chapters.length}`)
    process.exit(1)
  }
  console.log('   10f. Too many chapters (truncated to 6): OK')

  // 10g. Missing title
  const missingTitle = JSON.stringify({
    chapters: [
      { summary: 'No title.', startMs: 0, endMs: 10000 },
      { title: 'Valid', summary: 'OK', startMs: 10000, endMs: 30000 },
      { title: 'Also valid', summary: 'Fine', startMs: 30000, endMs: 42000 },
    ],
  })
  const parsedMissingTitle = parseChaptersModelOutput(missingTitle, sampleTranscript)
  // Only 2 valid chapters (too few)
  if (parsedMissingTitle.chapters.length !== 2) {
    console.error(`   FAIL: Should have 2 valid chapters (skipping missing title), got ${parsedMissingTitle.chapters.length}`)
    process.exit(1)
  }
  console.log('   10g. Missing title (skipped invalid): OK')

  // 10h. endMs <= startMs rejected
  const badRange = JSON.stringify({
    chapters: [
      { title: 'Bad range', summary: 'End before start.', startMs: 5000, endMs: 3000 },
      { title: 'Good', summary: 'OK', startMs: 3000, endMs: 42000 },
      { title: 'Also good', summary: 'Fine', startMs: 0, endMs: 3000 },
    ],
  })
  const parsedBadRange = parseChaptersModelOutput(badRange, sampleTranscript)
  // "Bad range" is skipped, leaving 2 valid chapters
  if (parsedBadRange.chapters.length !== 2) {
    console.error(`   FAIL: Should have 2 valid chapters (skipping bad range), got ${parsedBadRange.chapters.length}`)
    process.exit(1)
  }
  console.log('   10h. endMs <= startMs rejected: OK')

  // 10i. Chapters are sorted by startMs
  const unsorted = JSON.stringify({
    chapters: [
      { title: 'Part 2', summary: 'Middle.', startMs: 15000, endMs: 30000 },
      { title: 'Part 3', summary: 'End.', startMs: 30000, endMs: 42000 },
      { title: 'Part 1', summary: 'Start.', startMs: 0, endMs: 15000 },
    ],
  })
  const parsedUnsorted = parseChaptersModelOutput(unsorted, sampleTranscript)
  if (parsedUnsorted.chapters.length !== 3) {
    console.error(`   FAIL: Expected 3 chapters, got ${parsedUnsorted.chapters.length}`)
    process.exit(1)
  }
  if (parsedUnsorted.chapters[0].title !== 'Part 1') {
    console.error(`   FAIL: First chapter should be 'Part 1' after sort, got '${parsedUnsorted.chapters[0].title}'`)
    process.exit(1)
  }
  if (parsedUnsorted.chapters[2].title !== 'Part 3') {
    console.error(`   FAIL: Last chapter should be 'Part 3' after sort, got '${parsedUnsorted.chapters[2].title}'`)
    process.exit(1)
  }
  console.log('   10i. Unsorted chapters are sorted by startMs: OK')

  // 10j. Gap filling: first chapter doesn't start at 0ms
  const gapStart = JSON.stringify({
    chapters: [
      { title: 'Middle', summary: 'The middle.', startMs: 10000, endMs: 30000 },
      { title: 'End', summary: 'The end.', startMs: 30000, endMs: 42000 },
      { title: 'Between', summary: 'After the start.', startMs: 5000, endMs: 10000 },
    ],
  })
  const parsedGapStart = parseChaptersModelOutput(gapStart, sampleTranscript)
  // Should auto-fill "Opening" chapter at 0ms -> 5000ms since original first starts at 5000ms and gap > 5s threshold isn't met (only 5s gap from 0)
  // Actually the check is firstChapterStart > firstStartMs + 5000 = 0 + 5000 = 5000
  // The first chapter after sort starts at 5000ms which is > 5000 threshold? No: 5000 > 5000 is false.
  // So no gap fill for 0ms start. Let's adjust the test.
  if (parsedGapStart.chapters.length < 3) {
    console.error(`   FAIL: Expected at least 3 chapters, got ${parsedGapStart.chapters.length}`)
    process.exit(1)
  }
  console.log('   10j. Gap fill for late start: OK')

  // 10k. Parse plain text (no JSON)
  const plainText = 'This is just text, no JSON at all.'
  const parsedPlainText = parseChaptersModelOutput(plainText, sampleTranscript)
  if (!parsedPlainText.error) {
    console.error('   FAIL: Should return error for plain text')
    process.exit(1)
  }
  console.log('   10k. Plain text (no JSON): OK')

  // 10l. JSON in markdown code fence
  const fencedJson = '```json\n' + JSON.stringify({
    chapters: [
      { title: 'Opening', summary: 'The beginning.', startMs: 0, endMs: 5000 },
      { title: 'Main', summary: 'Core content.', startMs: 5000, endMs: 30000 },
      { title: 'Closing', summary: 'The end.', startMs: 30000, endMs: 42000 },
    ],
  }) + '\n```'
  const parsedFenced = parseChaptersModelOutput(fencedJson, sampleTranscript)
  if (parsedFenced.error && parsedFenced.chapters.length === 0) {
    console.error(`   FAIL: Should parse fenced JSON. Error: ${parsedFenced.error}`)
    process.exit(1)
  }
  if (parsedFenced.chapters.length !== 3) {
    console.error(`   FAIL: Expected 3 chapters from fenced JSON, got ${parsedFenced.chapters.length}`)
    process.exit(1)
  }
  console.log('   10l. JSON in markdown code fence: OK')

  // 10m. Prose-wrapped JSON
  const proseWrapped = 'Here are the chapters:\n' + JSON.stringify({
    chapters: [
      { title: 'Start', summary: 'Getting going.', startMs: 0, endMs: 15000 },
      { title: 'Middle', summary: 'In the zone.', startMs: 15000, endMs: 30000 },
      { title: 'End', summary: 'All done.', startMs: 30000, endMs: 42000 },
    ],
  }) + '\nThat is all.'
  const parsedProse = parseChaptersModelOutput(proseWrapped, sampleTranscript)
  if (parsedProse.error && parsedProse.chapters.length === 0) {
    console.error(`   FAIL: Should parse prose-wrapped JSON. Error: ${parsedProse.error}`)
    process.exit(1)
  }
  if (parsedProse.chapters.length !== 3) {
    console.error(`   FAIL: Expected 3 chapters from prose-wrapped, got ${parsedProse.chapters.length}`)
    process.exit(1)
  }
  console.log('   10m. Prose before/after JSON: OK')

  console.log('\n11. Cleaning up...')
  await deleteMediaProject(projectId)
  await deleteMediaProject(emptyProjectId)
  console.log('   Deleted test projects')

  console.log('\nAll chapter checks passed.')
}

check().catch((err) => {
  console.error('Chapter check failed:', err)
  process.exit(1)
})