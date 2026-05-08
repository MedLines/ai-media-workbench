import { createLocalMediaProject } from './create-local-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { deleteProjectMediaDirectory } from './local-media-storage'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { db } from '@/db/index'
import { mediaProjects } from '@/db/schema'
import { eq } from 'drizzle-orm'

async function check() {
  console.log('Testing replace transcript segments mutation\n')

  let projectId: string | undefined

  try {
    console.log('1. Creating temp local project...')
    const result = await createLocalMediaProject({
      title: 'Transcript Test Project',
      originalFileName: 'transcript-test.mp3',
      fileData: Buffer.from('fake audio for transcript test'),
    })
    projectId = result.projectId
    console.log('   Created:', projectId)

    console.log('2. Replacing transcript segments (3 segments)...')
    const replaceResult = await replaceProjectTranscriptSegments(projectId, [
      { text: 'Hello and welcome to the show.', startMs: 0, endMs: 3500 },
      { text: 'Today we are talking about creativity.', startMs: 3500, endMs: 7200, speaker: 'Host' },
      { text: 'Can machines be creative?', startMs: 7200, endMs: 10500, speaker: 'Host' },
    ])
    console.log('   Inserted count:', replaceResult.insertedCount)

    if (replaceResult.insertedCount !== 3) {
      console.error('   FAIL: expected 3 segments, got', replaceResult.insertedCount)
      process.exit(1)
    }

    console.log('3. Reloading project and verifying transcript...')
    const project = await getMediaProjectById(projectId)
    if (!project) {
      console.error('   FAIL: project not found')
      process.exit(1)
    }
    if (project.transcript.length !== 3) {
      console.error('   FAIL: expected 3 segments, got', project.transcript.length)
      process.exit(1)
    }
    const seg0 = project.transcript[0]
    const seg1 = project.transcript[1]
    const seg2 = project.transcript[2]

    if (seg0.text !== 'Hello and welcome to the show.') {
      console.error('   FAIL: seg0 text wrong:', seg0.text)
      process.exit(1)
    }
    if (seg0.startMs !== 0 || seg0.endMs !== 3500) {
      console.error('   FAIL: seg0 timestamps wrong:', seg0.startMs, seg0.endMs)
      process.exit(1)
    }
    if (seg1.speaker !== 'Host') {
      console.error('   FAIL: seg1 speaker wrong:', seg1.speaker)
      process.exit(1)
    }
    if (seg2.startMs !== 7200) {
      console.error('   FAIL: seg2 startMs wrong:', seg2.startMs)
      process.exit(1)
    }
    console.log('   Segment 0:', seg0.text, `${seg0.startMs}-${seg0.endMs}ms`, seg0.speaker ?? '(no speaker)')
    console.log('   Segment 1:', seg1.text, `${seg1.startMs}-${seg1.endMs}ms`, seg1.speaker)
    console.log('   Segment 2:', seg2.text, `${seg2.startMs}-${seg2.endMs}ms`, seg2.speaker)

    console.log('4. Replacing with 2 segments (override test)...')
    const replaceResult2 = await replaceProjectTranscriptSegments(projectId, [
      { id: 'seg-fixed-01', text: 'Replacement segment one.', startMs: 100, endMs: 500 },
      { id: 'seg-fixed-02', text: 'Replacement segment two.', startMs: 500, endMs: 900 },
    ])
    console.log('   Inserted count:', replaceResult2.insertedCount)

    const project2 = await getMediaProjectById(projectId)
    if (!project2) {
      console.error('   FAIL: project not found after second replace')
      process.exit(1)
    }
    if (project2.transcript.length !== 2) {
      console.error('   FAIL: expected 2 segments after override, got', project2.transcript.length)
      process.exit(1)
    }
    if (project2.transcript[0].id !== 'seg-fixed-01') {
      console.error('   FAIL: expected seg-fixed-01, got', project2.transcript[0].id)
      process.exit(1)
    }
    console.log('   Override segment 0:', project2.transcript[0].id, project2.transcript[0].text)
    console.log('   Override segment 1:', project2.transcript[1].id, project2.transcript[1].text)

    console.log('5. Testing validation...')
    try {
      await replaceProjectTranscriptSegments(projectId, [
        { text: '', startMs: 0, endMs: 100 },
      ])
      console.error('   FAIL: empty text should have thrown')
      process.exit(1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('non-empty')) {
        console.log('   Correctly rejected empty text:', msg)
      } else {
        throw err
      }
    }

    try {
      await replaceProjectTranscriptSegments(projectId, [
        { text: 'bad', startMs: 500, endMs: 100 },
      ])
      console.error('   FAIL: endMs < startMs should have thrown')
      process.exit(1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('must be >=')) {
        console.log('   Correctly rejected endMs < startMs:', msg)
      } else {
        throw err
      }
    }

    console.log('6. Testing transaction safety (failed replacement preserves existing rows)...')
    await replaceProjectTranscriptSegments(projectId, [
      { id: 'seg-safe-01', text: 'Original segment that should survive.', startMs: 0, endMs: 5000 },
      { id: 'seg-safe-02', text: 'Another original segment.', startMs: 5000, endMs: 10000 },
    ])
    const beforeFail = await getMediaProjectById(projectId)
    if (!beforeFail || beforeFail.transcript.length !== 2) {
      console.error('   FAIL: setup for safety check failed, expected 2 segments')
      process.exit(1)
    }
    console.log('   Set up 2 segments for safety test.')

    try {
      await replaceProjectTranscriptSegments(projectId, [
        { text: 'This replacement should fail.', startMs: 100, endMs: 500 },
        { text: '', startMs: 500, endMs: 1000 },
      ])
      console.error('   FAIL: invalid replacement should have thrown')
      process.exit(1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log('   Invalid replacement threw (expected):', msg)
    }

    const afterFail = await getMediaProjectById(projectId)
    if (!afterFail) {
      console.error('   FAIL: project not found after failed replacement')
      process.exit(1)
    }
    if (afterFail.transcript.length !== 2) {
      console.error('   FAIL: expected 2 segments after failed replacement, got', afterFail.transcript.length)
      console.error('   SEGMENTS:', afterFail.transcript.map((s) => s.text))
      process.exit(1)
    }
    if (afterFail.transcript[0].text !== 'Original segment that should survive.') {
      console.error('   FAIL: first segment text changed after failed replacement:', afterFail.transcript[0].text)
      process.exit(1)
    }
    console.log('   Original segments preserved after failed replacement.')
    console.log('   Segment 0:', afterFail.transcript[0].text)
    console.log('   Segment 1:', afterFail.transcript[1].text)

    console.log('\n7. Cleaning up...')
    await db.delete(mediaProjects).where(eq(mediaProjects.id, projectId!))
    console.log('   Deleted DB row:', projectId)
    deleteProjectMediaDirectory(projectId!)
    console.log('   Deleted media directory:', projectId)

    console.log('\nAll transcript segments mutation checks passed.')
  } catch (err) {
    console.error('Transcript segments mutation check failed:', err)
    if (projectId) {
      await db.delete(mediaProjects).where(eq(mediaProjects.id, projectId)).catch(() => {})
      deleteProjectMediaDirectory(projectId)
    }
    process.exit(1)
  }
}

check()