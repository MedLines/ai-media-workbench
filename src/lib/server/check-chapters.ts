import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { replaceProjectChapters } from '@/db/queries/update-chapters'
import type { ReplaceChapterInput } from '@/db/queries/update-chapters'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import {
  generateChapters,
  parseChaptersModelOutput,
  acceptableChapterRange,
  shouldUseRepresentativeContext,
  planCoverageChapterWindows,
  buildCoverageWindowContexts,
  parseCoverageModelOutput,
  applyCoverageWindowChapters,
  validateLongTranscriptCoverage,
} from '@/lib/server/generate-chapters'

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

  console.log('\n10. Testing parseChaptersModelOutput (duration-aware)...')

  const sampleTranscript = [
    { id: 'seg-a', startMs: 0, endMs: 5000, text: 'Hello and welcome.' },
    { id: 'seg-b', startMs: 5000, endMs: 15000, text: 'The main discussion begins.' },
    { id: 'seg-c', startMs: 15000, endMs: 30000, text: 'This is the deep dive.' },
    { id: 'seg-d', startMs: 30000, endMs: 42000, text: 'Wrapping up.' },
  ]

  const shortTranscript = [
    { id: 'seg-x', startMs: 0, endMs: 5000, text: 'A brief clip.' },
  ]

  // 10a. acceptableChapterRange for short audio (<120s)
  const shortRange = acceptableChapterRange(shortTranscript)
  console.log(`   10a. Short audio (<120s) range: min=${shortRange.min}, max=${shortRange.max}`)
  if (shortRange.min !== 1) {
    console.error(`   FAIL: Expected min=1 for short transcript, got min=${shortRange.min}`)
    process.exit(1)
  }
  if (shortRange.max > 3) {
    console.error(`   FAIL: Expected max<=3 for short transcript, got max=${shortRange.max}`)
    process.exit(1)
  }
  console.log('   10a. acceptableChapterRange for short audio: OK')

  // 10b. acceptableChapterRange for ~42s medium audio
  const medRange = acceptableChapterRange(sampleTranscript)
  console.log(`   10b. Medium audio (~42s) range: min=${medRange.min}, max=${medRange.max}`)
  if (medRange.min > 2) {
    console.error(`   FAIL: Expected min<=2 for 42s transcript, got min=${medRange.min}`)
    process.exit(1)
  }
  console.log('   10b. acceptableChapterRange for medium audio: OK')

  // 10c. acceptableChapterRange for long audio (>600s)
  const longTranscript = Array.from({ length: 30 }, (_, i) => ({
    id: `seg-long-${i}`,
    startMs: i * 25000,
    endMs: (i + 1) * 25000,
    text: `Long segment ${i}.`,
  }))
  const longRange = acceptableChapterRange(longTranscript)
  console.log(`   10c. Long audio (~750s) range: min=${longRange.min}, max=${longRange.max}`)
  if (longRange.min < 2) {
    console.error(`   FAIL: Expected min>=2 for long transcript, got min=${longRange.min}`)
    process.exit(1)
  }
  console.log('   10c. acceptableChapterRange for long audio: OK')

  // 10d. Canonical { chapters: [...] } shape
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
  console.log('   10d. Canonical { chapters: [...] } shape: OK')

  // 10e. Legacy top-level array (backward compatible)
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
  console.log('   10e. Legacy top-level array: OK')

  // 10f. Single object (should be rejected)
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
  console.log('   10f. Single object rejection: OK')

  // 10g. Empty chapters array
  const emptyArray = JSON.stringify({ chapters: [] })
  const parsedEmpty = parseChaptersModelOutput(emptyArray, sampleTranscript)
  if (!parsedEmpty.error) {
    console.error('   FAIL: Should reject empty chapters array')
    process.exit(1)
  }
  console.log('   10g. Empty chapters array rejection: OK')

  // 10h. Single chapter for short transcript (now acceptable)
  const singleChapterJson = JSON.stringify({
    chapters: [
      { title: 'Complete episode', summary: 'The whole recording in one chapter.', startMs: 0, endMs: 5000 },
    ],
  })
  const parsedSingleChapter = parseChaptersModelOutput(singleChapterJson, shortTranscript)
  if (parsedSingleChapter.error && parsedSingleChapter.chapters.length === 0) {
    console.error(`   FAIL: Should accept 1 chapter for short transcript. Error: ${parsedSingleChapter.error}`)
    process.exit(1)
  }
  if (parsedSingleChapter.chapters.length !== 1) {
    console.error(`   FAIL: Expected 1 chapter for short transcript, got ${parsedSingleChapter.chapters.length}`)
    process.exit(1)
  }
  console.log('   10h. Single chapter acceptable for short transcript: OK')

  // 10i. Single chapter for medium transcript (too few, should trigger retryReason)
  const singleChapterMedJson = JSON.stringify({
    chapters: [
      { title: 'Complete episode', summary: 'The whole recording.', startMs: 0, endMs: 42000 },
    ],
  })
  const parsedSingleMed = parseChaptersModelOutput(singleChapterMedJson, sampleTranscript)
  // Medium audio (42s) has range min=1, so 1 chapter is acceptable
  if (parsedSingleMed.error && parsedSingleMed.chapters.length === 0) {
    console.error(`   FAIL: Should accept 1 chapter for 42s transcript. Error: ${parsedSingleMed.error}`)
    process.exit(1)
  }
  console.log('   10i. Single chapter acceptable for 42s transcript: OK')

  // 10j. Too many chapters (8, should be truncated to range max)
  const tooManyChapters = Array.from({ length: 8 }, (_, i) => ({
    title: `Chapter ${i + 1}`,
    summary: `Part ${i + 1}.`,
    startMs: i * 5000,
    endMs: (i + 1) * 5000,
  }))
  const tooManyJson = JSON.stringify({ chapters: tooManyChapters })
  const parsedMany = parseChaptersModelOutput(tooManyJson, sampleTranscript)
  if (parsedMany.chapters.length !== medRange.max) {
    console.error(`   FAIL: Should truncate to ${medRange.max} chapters, got ${parsedMany.chapters.length}`)
    process.exit(1)
  }
  console.log(`   10j. Too many chapters (truncated to ${medRange.max}): OK`)

// 10k. Missing title (skipped invalid, gap may fill)
  const missingTitle = JSON.stringify({
    chapters: [
      { summary: 'No title.', startMs: 0, endMs: 10000 },
      { title: 'Valid', summary: 'OK', startMs: 10000, endMs: 30000 },
      { title: 'Also valid', summary: 'Fine', startMs: 30000, endMs: 42000 },
    ],
  })
  const parsedMissingTitle = parseChaptersModelOutput(missingTitle, sampleTranscript)
  // Title-missing chapter is skipped, leaving 2 valid.
  // Since first valid starts at 10000ms (> 5000ms gap threshold), gap fill adds "Opening".
  // Result: 2 valid + 1 gap-fill = 3.
  if (parsedMissingTitle.chapters.length < 2) {
    console.error(`   FAIL: Should have at least 2 valid chapters, got ${parsedMissingTitle.chapters.length}`)
    process.exit(1)
  }
  console.log('   10k. Missing title (skipped invalid): OK')

  // 10l. endMs <= startMs rejected
  const badRange = JSON.stringify({
    chapters: [
      { title: 'Bad range', summary: 'End before start.', startMs: 5000, endMs: 3000 },
      { title: 'Good', summary: 'OK', startMs: 3000, endMs: 42000 },
      { title: 'Also good', summary: 'Fine', startMs: 0, endMs: 3000 },
    ],
  })
  const parsedBadRange = parseChaptersModelOutput(badRange, sampleTranscript)
  if (parsedBadRange.chapters.length !== 2) {
    console.error(`   FAIL: Should have 2 valid chapters (skipping bad range), got ${parsedBadRange.chapters.length}`)
    process.exit(1)
  }
  console.log('   10l. endMs <= startMs rejected: OK')

  // 10m. Chapters are sorted by startMs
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
  console.log('   10m. Unsorted chapters are sorted by startMs: OK')

  // 10n. Gap filling with proportional threshold
  const gapStart = JSON.stringify({
    chapters: [
      { title: 'Middle', summary: 'The middle.', startMs: 10000, endMs: 30000 },
      { title: 'End', summary: 'The end.', startMs: 30000, endMs: 42000 },
      { title: 'Between', summary: 'After the start.', startMs: 5000, endMs: 10000 },
    ],
  })
  const parsedGapStart = parseChaptersModelOutput(gapStart, sampleTranscript)
  if (parsedGapStart.chapters.length < 3) {
    console.error(`   FAIL: Expected at least 3 chapters, got ${parsedGapStart.chapters.length}`)
    process.exit(1)
  }
  console.log('   10n. Gap fill for late start: OK')

  // 10o. Parse plain text (no JSON)
  const plainText = 'This is just text, no JSON at all.'
  const parsedPlainText = parseChaptersModelOutput(plainText, sampleTranscript)
  if (!parsedPlainText.error) {
    console.error('   FAIL: Should return error for plain text')
    process.exit(1)
  }
  console.log('   10o. Plain text (no JSON): OK')

  // 10p. JSON in markdown code fence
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
  console.log('   10p. JSON in markdown code fence: OK')

  // 10q. Prose-wrapped JSON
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
  console.log('   10q. Prose before/after JSON: OK')

  // 10r. Two chapters for medium transcript (should be valid)
  const twoChaptersJson = JSON.stringify({
    chapters: [
      { title: 'Part 1', summary: 'The first half.', startMs: 0, endMs: 21000 },
      { title: 'Part 2', summary: 'The second half.', startMs: 21000, endMs: 42000 },
    ],
  })
  const parsedTwo = parseChaptersModelOutput(twoChaptersJson, sampleTranscript)
  if (parsedTwo.error && parsedTwo.chapters.length === 0) {
    console.error(`   FAIL: Should accept 2 chapters for medium transcript. Error: ${parsedTwo.error}`)
    process.exit(1)
  }
  if (parsedTwo.chapters.length !== 2) {
    console.error(`   FAIL: Expected 2 chapters, got ${parsedTwo.chapters.length}`)
    process.exit(1)
  }
  console.log('   10r. Two chapters for medium transcript: OK')

  // 10s. Zero valid chapters after all are skipped
  const allInvalidJson = JSON.stringify({
    chapters: [
      { title: '', summary: 'No title', startMs: 0, endMs: 10000 },
    ],
  })
  const parsedAllInvalid = parseChaptersModelOutput(allInvalidJson, sampleTranscript)
  if (parsedAllInvalid.chapters.length !== 0 || !parsedAllInvalid.error) {
    console.error(`   FAIL: Should have 0 chapters and an error when all are invalid. Got ${parsedAllInvalid.chapters.length} chapters, error: ${parsedAllInvalid.error}`)
    process.exit(1)
  }
  console.log('   10s. All invalid chapters: OK (error + 0 chapters)')

  console.log('\n11. Testing coverage-first long transcript chapter planning...')

  // 11a. short transcript should stay single-pass path
  if (shouldUseRepresentativeContext(sampleTranscript)) {
    console.error('   FAIL: short transcript should not use long coverage-window path')
    process.exit(1)
  }
  console.log('   11a. Short transcript stays simple/single-pass: OK')

  // 11b. long transcript should use coverage-window path
  if (!shouldUseRepresentativeContext(longTranscript)) {
    console.error('   FAIL: long transcript should use coverage-window path')
    process.exit(1)
  }
  const longWindows = planCoverageChapterWindows(longTranscript)
  if (longWindows.length < 4 || longWindows.length > 6) {
    console.error(`   FAIL: Medium-long transcript should plan ~4-6 windows, got ${longWindows.length}`)
    process.exit(1)
  }
  if (longWindows[0].startMs !== longTranscript[0].startMs) {
    console.error('   FAIL: First coverage window should start at transcript start')
    process.exit(1)
  }
  if (longWindows[longWindows.length - 1].endMs !== longTranscript[longTranscript.length - 1].endMs) {
    console.error('   FAIL: Last coverage window should end at transcript end')
    process.exit(1)
  }
  for (let i = 1; i < longWindows.length; i++) {
    if (longWindows[i].startMs < longWindows[i - 1].endMs) {
      console.error('   FAIL: Coverage windows should be ordered and non-overlapping')
      process.exit(1)
    }
  }
  console.log(`   11b. Long transcript windows cover full timeline (${longWindows.length} windows): OK`)

  // 11c. each coverage window gets representative context
  const longWindowContexts = buildCoverageWindowContexts(longTranscript, longWindows)
  if (longWindowContexts.some((ctx) => ctx.segments.length === 0)) {
    console.error('   FAIL: Every coverage window should include representative segments')
    process.exit(1)
  }
  const hasEarlyWindow = longWindowContexts.some((ctx) => ctx.window.startMs === longTranscript[0].startMs)
  const hasLateWindow = longWindowContexts.some((ctx) => ctx.window.endMs === longTranscript[longTranscript.length - 1].endMs)
  if (!hasEarlyWindow || !hasLateWindow) {
    console.error('   FAIL: Coverage windows should include beginning and ending timeline windows')
    process.exit(1)
  }
  console.log('   11c. Coverage windows include representative transcript context: OK')

  // 11d. parse coverage response shape
  const coverageJson = JSON.stringify({
    chapters: longWindows.map((window) => ({
      windowIndex: window.windowIndex,
      title: `Window ${window.windowIndex + 1}`,
      summary: `Summary for window ${window.windowIndex + 1}.`,
    })),
  })
  const parsedCoverage = parseCoverageModelOutput(coverageJson, longWindows)
  if (parsedCoverage.error || parsedCoverage.chapters.length !== longWindows.length) {
    console.error(`   FAIL: Coverage JSON should parse and include all windows. Error: ${parsedCoverage.error}`)
    process.exit(1)
  }
  const mappedCoverage = applyCoverageWindowChapters(longWindows, parsedCoverage.chapters)
  if (mappedCoverage[0].startMs !== longWindows[0].startMs || mappedCoverage[mappedCoverage.length - 1].endMs !== longWindows[longWindows.length - 1].endMs) {
    console.error('   FAIL: Mapped coverage chapters should preserve planned window timestamps')
    process.exit(1)
  }
  console.log('   11d. Coverage parse + timestamp preservation: OK')

  // 11e. reject clustered early-only chapters
  const clusteredEarly: ReplaceChapterInput[] = [
    { title: 'Early 1', summary: 'Early part only.', startMs: 0, endMs: 120000 },
    { title: 'Early 2', summary: 'Still early.', startMs: 120000, endMs: 240000 },
    { title: 'Early 3', summary: 'Still early.', startMs: 240000, endMs: 300000 },
  ]
  const clusteredValidation = validateLongTranscriptCoverage(clusteredEarly, longTranscript)
  if (clusteredValidation.ok) {
    console.error('   FAIL: Clustered early-only chapters should fail coverage validation')
    process.exit(1)
  }
  console.log('   11e. Clustered early-only chapters rejected: OK')

  // 11f. one-hour transcript plans 6-10 windows and validates full coverage
  const oneHourTranscript = Array.from({ length: 120 }, (_, i) => ({
    id: `seg-hour-${i}`,
    startMs: i * 30000,
    endMs: (i + 1) * 30000,
    text: `Hour segment ${i}.`,
  }))
  const oneHourWindows = planCoverageChapterWindows(oneHourTranscript)
  if (oneHourWindows.length < 6 || oneHourWindows.length > 10) {
    console.error(`   FAIL: 1-hour transcript should plan ~6-10 windows, got ${oneHourWindows.length}`)
    process.exit(1)
  }
  const oneHourModelChapters = oneHourWindows.map((window) => ({
    windowIndex: window.windowIndex,
    title: `Hour chapter ${window.windowIndex + 1}`,
    summary: `Covers timeline window ${window.windowIndex + 1}.`,
  }))
  const oneHourMapped = applyCoverageWindowChapters(oneHourWindows, oneHourModelChapters)
  const oneHourCoverage = validateLongTranscriptCoverage(oneHourMapped, oneHourTranscript)
  if (!oneHourCoverage.ok) {
    console.error(`   FAIL: One-hour mapped coverage should pass validation. ${oneHourCoverage.error}`)
    process.exit(1)
  }
  console.log(`   11f. One-hour transcript coverage plan (${oneHourWindows.length} windows): OK`)

  // 11g. missing window index is rejected
  const missingWindowJson = JSON.stringify({
    chapters: longWindows.slice(0, -1).map((window) => ({
      windowIndex: window.windowIndex,
      title: `Window ${window.windowIndex + 1}`,
      summary: `Summary for window ${window.windowIndex + 1}.`,
    })),
  })
  const parsedMissingWindow = parseCoverageModelOutput(missingWindowJson, longWindows)
  if (!parsedMissingWindow.error) {
    console.error('   FAIL: Missing coverage windowIndex should fail parsing')
    process.exit(1)
  }
  console.log('   11g. Missing coverage windows rejected: OK')

  console.log('\n12. Cleaning up...')
  await deleteMediaProject(projectId)
  await deleteMediaProject(emptyProjectId)
  console.log('   Deleted test projects')

  console.log('\nAll chapter checks passed.')
}

check().catch((err) => {
  console.error('Chapter check failed:', err)
  process.exit(1)
})
