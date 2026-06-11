import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { appendProjectQaExchange } from '@/db/queries/update-qa-messages'
import type { SourceRange } from '@/lib/workbench/types'

async function check() {
  console.log('Testing Q&A history persistence\n')

  console.log('1. Creating temp local project...')
  const projectId = `proj-qa-hist-${Date.now()}`
  await createMediaProject({
    id: projectId,
    title: 'Q&A History Check',
    description: 'Temporary project for Q&A history check',
    runtimeMode: 'local',
    jobState: { status: 'idle', progress: 0 },
  })
  console.log(`   Created: ${projectId}`)

  console.log('\n2. Adding transcript segments...')
  const segmentResult = await replaceProjectTranscriptSegments(projectId, [
    { text: 'The quick brown fox jumps over the lazy dog.', startMs: 0, endMs: 5000, speaker: 'Announcer' },
    { text: 'Artificial intelligence has changed how we think about creativity.', startMs: 5000, endMs: 12000, speaker: 'Host' },
    { text: 'The debate about machine creativity continues.', startMs: 12000, endMs: 20000, speaker: 'Guest' },
  ])
  console.log(`   Inserted ${segmentResult.insertedCount} segments`)

  console.log('\n3. Testing appendProjectQaExchange...')
  const citations: SourceRange[] = [
    {
      segmentId: 'seg-fox-02',
      startMs: 5000,
      endMs: 12000,
      text: 'Artificial intelligence has changed how we think about creativity.',
    },
  ]
  const appendResult = await appendProjectQaExchange(projectId, {
    question: 'What does the transcript say about creativity?',
    answer: 'The host discusses how artificial intelligence has changed thinking about creativity.',
    citations,
  })
  console.log(`   Append result: userMessageId=${appendResult.userMessageId}, assistantMessageId=${appendResult.assistantMessageId}`)

  console.log('\n4. Reloading project and verifying Q&A messages...')
  const project = await getMediaProjectById(projectId)
  if (!project) {
    console.error('   FAIL: Project not found')
    process.exit(1)
  }
  console.log(`   Q&A message count: ${project.qaMessages.length}`)

  if (project.qaMessages.length !== 2) {
    console.error(`   FAIL: Expected 2 Q&A messages, got ${project.qaMessages.length}`)
    process.exit(1)
  }

  const userMsg = project.qaMessages[0]
  const assistantMsg = project.qaMessages[1]

  if (userMsg.role !== 'user') {
    console.error(`   FAIL: First message should be user, got ${userMsg.role}`)
    process.exit(1)
  }
  if (userMsg.content !== 'What does the transcript say about creativity?') {
    console.error(`   FAIL: User content mismatch: "${userMsg.content}"`)
    process.exit(1)
  }
  console.log(`   User message: "${userMsg.content}"`)

  if (assistantMsg.role !== 'assistant') {
    console.error(`   FAIL: Second message should be assistant, got ${assistantMsg.role}`)
    process.exit(1)
  }

  if (typeof assistantMsg.content === 'string') {
    console.error(`   FAIL: Assistant content should be an AnswerBlock or StructuredAnswer, got string`)
    process.exit(1)
  }

  if ('kind' in assistantMsg.content && assistantMsg.content.kind === 'blocks') {
    console.error('   FAIL: Legacy append should persist AnswerBlock, not StructuredAnswer')
    process.exit(1)
  }

  const assistantContent = assistantMsg.content
  if (!('text' in assistantContent)) {
    console.error('   FAIL: Legacy append should persist AnswerBlock with text field')
    process.exit(1)
  }
  if (assistantContent.text !== 'The host discusses how artificial intelligence has changed thinking about creativity.') {
    console.error(`   FAIL: Assistant text mismatch: "${assistantContent.text}"`)
    process.exit(1)
  }
  if (!assistantContent.citations || !assistantContent.citations.ranges) {
    console.error('   FAIL: Assistant content missing citations.ranges')
    process.exit(1)
  }
  if (assistantContent.citations.ranges.length !== 1) {
    console.error(`   FAIL: Expected 1 citation range, got ${assistantContent.citations.ranges.length}`)
    process.exit(1)
  }

  const storedRange = assistantContent.citations.ranges[0]
  if (storedRange.segmentId !== 'seg-fox-02') {
    console.error(`   FAIL: Expected citation segmentId "seg-fox-02", got "${storedRange.segmentId}"`)
    process.exit(1)
  }
  if (storedRange.startMs !== 5000) {
    console.error(`   FAIL: Expected citation startMs 5000, got ${storedRange.startMs}`)
    process.exit(1)
  }
  if (storedRange.endMs !== 12000) {
    console.error(`   FAIL: Expected citation endMs 12000, got ${storedRange.endMs}`)
    process.exit(1)
  }
  console.log(`   Assistant message: "${assistantContent.text}"`)
  console.log(`   Citation: segmentId=${storedRange.segmentId} ${storedRange.startMs}-${storedRange.endMs}ms`)

  console.log('\n5. Appending a second Q&A exchange...')
  const secondCitations: SourceRange[] = [
    {
      segmentId: 'seg-fox-03',
      startMs: 12000,
      endMs: 20000,
      text: 'The debate about machine creativity continues.',
    },
  ]
  await appendProjectQaExchange(projectId, {
    question: 'Is there a debate about machines?',
    answer: 'Yes, the guest mentions that the debate about machine creativity continues.',
    citations: secondCitations,
  })

  const projectAfter2 = await getMediaProjectById(projectId)
  if (!projectAfter2) {
    console.error('   FAIL: Project not found after second append')
    process.exit(1)
  }

  if (projectAfter2.qaMessages.length !== 4) {
    console.error(`   FAIL: Expected 4 Q&A messages after two exchanges, got ${projectAfter2.qaMessages.length}`)
    process.exit(1)
  }

  const thirdMsg = projectAfter2.qaMessages[2]
  const fourthMsg = projectAfter2.qaMessages[3]
  if (thirdMsg.role !== 'user' || thirdMsg.content !== 'Is there a debate about machines?') {
    console.error(`   FAIL: Second user message mismatch. role=${thirdMsg.role}, content="${thirdMsg.content}"`)
    process.exit(1)
  }
  console.log(`   Second exchange: user="${thirdMsg.content}", assistant has citations`)

  const secondAssistantCitations = typeof fourthMsg.content === 'string' ? { ranges: [] } : fourthMsg.content.citations
  if (secondAssistantCitations.ranges[0].segmentId !== 'seg-fox-03') {
    console.error(`   FAIL: Second assistant citation should reference seg-fox-03, got "${secondAssistantCitations.ranges[0].segmentId}"`)
    process.exit(1)
  }
  console.log('   Second exchange citations round-trip: OK')

  console.log('\n6. Testing validation: empty question...')
  try {
    await appendProjectQaExchange(projectId, {
      question: '',
      answer: 'Some answer',
      citations: [],
    })
    console.error('   FAIL: Should have rejected empty question')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected empty question: ${err instanceof Error ? err.message : String(err)}`)
  }

  console.log('\n7. Testing validation: empty answer...')
  try {
    await appendProjectQaExchange(projectId, {
      question: 'Valid question?',
      answer: '   ',
      citations: [],
    })
    console.error('   FAIL: Should have rejected empty answer')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected empty answer: ${err instanceof Error ? err.message : String(err)}`)
  }

  console.log('\n8. Testing validation: citation with missing segmentId...')
  try {
    await appendProjectQaExchange(projectId, {
      question: 'Valid question?',
      answer: 'Valid answer.',
      citations: [
        { segmentId: '', startMs: 0, endMs: 1000 } as SourceRange,
      ],
    })
    console.error('   FAIL: Should have rejected citation with empty segmentId')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected empty segmentId: ${err instanceof Error ? err.message : String(err)}`)
  }

  console.log('\n9. Testing validation: citation with non-number startMs...')
  try {
    await appendProjectQaExchange(projectId, {
      question: 'Valid question?',
      answer: 'Valid answer.',
      citations: [
        { segmentId: 'seg-fox-01', startMs: 'bad' as unknown as number, endMs: 1000 },
      ],
    })
    console.error('   FAIL: Should have rejected citation with non-number startMs')
    process.exit(1)
  } catch (err) {
    console.log(`   Correctly rejected non-number startMs: ${err instanceof Error ? err.message : String(err)}`)
  }

  console.log('\n10. Testing transaction safety: failed append should not create partial messages...')
  const projectBeforeFail = await getMediaProjectById(projectId)
  const countBefore = projectBeforeFail!.qaMessages.length

  try {
    await appendProjectQaExchange(projectId, {
      question: 'Good question',
      answer: '',
      citations: [],
    })
    console.error('   FAIL: Should have rejected empty answer')
    process.exit(1)
  } catch {
    // expected
  }

  const projectAfterFail = await getMediaProjectById(projectId)
  if (projectAfterFail!.qaMessages.length !== countBefore) {
    console.error(`   FAIL: Message count should be unchanged after failed append. Before: ${countBefore}, After: ${projectAfterFail!.qaMessages.length}`)
    process.exit(1)
  }
  console.log('   No partial messages after failed append: OK')

  console.log('\n11. Testing exchange with no citations...')
  const noCitResult = await appendProjectQaExchange(projectId, {
    question: 'What is this about?',
    answer: 'This is a general overview with no specific citation.',
    citations: [],
  })
  console.log(`   Exchange with no citations: userMessageId=${noCitResult.userMessageId}`)

  const projectAfterNoCit = await getMediaProjectById(projectId)
  const lastAssistant = projectAfterNoCit!.qaMessages[projectAfterNoCit!.qaMessages.length - 1]
  if (lastAssistant.role !== 'assistant') {
    console.error('   FAIL: Last message should be assistant')
    process.exit(1)
  }
  const lastContent = typeof lastAssistant.content === 'string' ? { text: lastAssistant.content, citations: { ranges: [] } } : lastAssistant.content
  if (lastContent.citations.ranges.length !== 0) {
    console.error(`   FAIL: Expected 0 citation ranges for no-citation exchange, got ${lastContent.citations.ranges.length}`)
    process.exit(1)
  }
  console.log('   No-citation exchange: OK')

  console.log('\n12. Testing exchange with multiple citations...')
  const multiCitResult = await appendProjectQaExchange(projectId, {
    question: 'What are the main topics?',
    answer: 'The transcript covers both AI creativity and the ongoing debate.',
    citations: [
      { segmentId: 'seg-fox-01', startMs: 0, endMs: 5000, text: 'The quick brown fox...' },
      { segmentId: 'seg-fox-02', startMs: 5000, endMs: 12000, text: 'AI has changed...' },
    ],
  })
  console.log(`   Multi-citation exchange: userMessageId=${multiCitResult.userMessageId}`)

  const projectAfterMulti = await getMediaProjectById(projectId)
  const multiCitAssistant = projectAfterMulti!.qaMessages[projectAfterMulti!.qaMessages.length - 1]
  const multiContent = typeof multiCitAssistant.content === 'string' ? { text: multiCitAssistant.content, citations: { ranges: [] } } : multiCitAssistant.content
  if (multiContent.citations.ranges.length !== 2) {
    console.error(`   FAIL: Expected 2 citation ranges, got ${multiContent.citations.ranges.length}`)
    process.exit(1)
  }
  console.log('   Multi-citation exchange: OK')

  const totalMessages = projectAfterMulti!.qaMessages.length
  console.log(`   Total Q&A messages: ${totalMessages} (expected 8: 4 exchanges × 2)`)

  console.log('\n13. Cleaning up...')
  await deleteMediaProject(projectId)
  console.log('   Deleted test project')

  console.log('\nAll Q&A history checks passed.')
}

check().catch((err) => {
  console.error('Q&A history check failed:', err)
  process.exit(1)
})