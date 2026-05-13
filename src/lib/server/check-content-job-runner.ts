import { startContentJob, isContentJobRunning, getRunningContentJobs } from '@/lib/server/content-job-runner'
import { createMediaProject } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { getMediaProjectById } from '@/db/queries/get-media-project'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function check() {
  console.log('Testing content job runner\n')

  let projectId: string | undefined
  let secondProjectId: string | undefined

  try {
    console.log('1. Creating test project...')
    projectId = `proj-content-${Date.now()}`
    await createMediaProject({
      id: projectId,
      title: 'Content Job Test',
      description: 'Temporary project for content job runner check',
      runtimeMode: 'local',
      jobState: { status: 'idle', progress: 0 },
    })

    console.log('\n2. Adding transcript segments...')
    await replaceProjectTranscriptSegments(projectId, [
      { text: 'This is the first test segment.', startMs: 0, endMs: 5000, speaker: 'Host' },
      { text: 'This is the second test segment.', startMs: 5000, endMs: 10000, speaker: 'Guest' },
      { text: 'This is the third segment about creativity.', startMs: 10000, endMs: 15000 },
    ])
    console.log('   Added 3 segments')

    console.log('\n3. Starting extracted-items job...')
    const r1 = startContentJob(projectId, 'extracted-items')
    if (!r1.success) {
      console.error('   FAIL: startContentJob returned error:', r1.error)
      process.exit(1)
    }
    if (r1.status !== 'started') {
      console.error('   FAIL: expected status "started", got:', r1.status)
      process.exit(1)
    }
    console.log('   Job started (status:', r1.status, ')')

    console.log('\n4. Verifying duplicate extracted-items job is rejected...')
    const r2 = startContentJob(projectId, 'extracted-items')
    if (!r2.success) {
      console.error('   FAIL: duplicate start should return success with already_running')
      process.exit(1)
    }
    if (r2.status !== 'already_running') {
      console.error('   FAIL: expected status "already_running", got:', r2.status)
      process.exit(1)
    }
    console.log('   Duplicate correctly returned already_running')

    console.log('\n5. Verifying isContentJobRunning...')
    if (!isContentJobRunning(projectId, 'extracted-items')) {
      console.error('   FAIL: expected extracted-items to be running')
      process.exit(1)
    }
    console.log('   isContentJobRunning(extracted-items) = true')

    console.log('\n6. Starting chapters job on same project (different type)...')
    const r3 = startContentJob(projectId, 'chapters')
    if (!r3.success) {
      console.error('   FAIL: chapters start returned error:', r3.error)
      process.exit(1)
    }
    console.log('   Chapters job started (status:', r3.status, ')')

    console.log('\n7. Verifying getRunningContentJobs...')
    const running = getRunningContentJobs(projectId)
    if (!running.includes('extracted-items')) {
      console.error('   FAIL: expected extracted-items in running jobs, got:', running)
      process.exit(1)
    }
    if (!running.includes('chapters')) {
      console.error('   FAIL: expected chapters in running jobs, got:', running)
      process.exit(1)
    }
    console.log('   Running content jobs:', running.join(', '))

    console.log('\n8. Verifying different project can start same task type...')
    secondProjectId = `proj-content2-${Date.now()}`
    await createMediaProject({
      id: secondProjectId,
      title: 'Content Job Test 2',
      description: 'Second temporary project',
      runtimeMode: 'local',
      jobState: { status: 'idle', progress: 0 },
    })
    await replaceProjectTranscriptSegments(secondProjectId, [
      { text: 'Another test segment.', startMs: 0, endMs: 5000 },
    ])

    const r4 = startContentJob(secondProjectId, 'extracted-items')
    if (!r4.success) {
      console.error('   FAIL: second project extracted-items start returned error')
      process.exit(1)
    }
    console.log('   Second project extracted-items job started (status:', r4.status, ')')

    console.log('\n9. Waiting for mock jobs to complete (max 10s)...')
    const maxWaitMs = 10_000
    const pollIntervalMs = 300
    const startTime = Date.now()
    let itemsDone = false
    let chaptersDone = false
    let items2Done = false

    while (Date.now() - startTime < maxWaitMs) {
      await sleep(pollIntervalMs)

      if (!itemsDone && !isContentJobRunning(projectId, 'extracted-items')) {
        itemsDone = true
        console.log('   Extracted-items job completed')
      }
      if (!chaptersDone && !isContentJobRunning(projectId, 'chapters')) {
        chaptersDone = true
        console.log('   Chapters job completed')
      }
      if (!items2Done && !isContentJobRunning(secondProjectId, 'extracted-items')) {
        items2Done = true
        console.log('   Second project extracted-items completed')
      }

      if (itemsDone && chaptersDone && items2Done) break
    }

    if (!itemsDone) {
      console.error('   FAIL: extracted-items job did not complete within timeout')
      process.exit(1)
    }
    if (!chaptersDone) {
      console.error('   FAIL: chapters job did not complete within timeout')
      process.exit(1)
    }
    if (!items2Done) {
      console.error('   FAIL: second project extracted-items job did not complete within timeout')
      process.exit(1)
    }

    console.log('\n10. Verifying generated content in DB...')
    const project = await getMediaProjectById(projectId)
    if (!project) {
      console.error('   FAIL: project not found')
      process.exit(1)
    }
    if (project.extractedItems.length === 0) {
      console.error('   FAIL: no extracted items found after generation')
      process.exit(1)
    }
    console.log('   Extracted items count:', project.extractedItems.length)

    if (project.chapters.length === 0) {
      console.error('   FAIL: no chapters found after generation')
      process.exit(1)
    }
    console.log('   Chapters count:', project.chapters.length)

    console.log('\n11. Verifying running map cleaned up...')
    await sleep(100)
    const stillRunning = getRunningContentJobs(projectId)
    if (stillRunning.length > 0) {
      console.error('   FAIL: expected no running jobs, got:', stillRunning)
      process.exit(1)
    }
    console.log('   Running map cleaned up correctly')

    console.log('\n12. Verifying re-generation after completion...')
    const r5 = startContentJob(projectId, 'extracted-items')
    if (!r5.success) {
      console.error('   FAIL: re-start should succeed')
      process.exit(1)
    }
    console.log('   Re-generation accepted (status:', r5.status, ')')

    console.log('\n13. Waiting for re-generation to complete...')
    let reDone = false
    const reStartTime = Date.now()
    while (Date.now() - reStartTime < maxWaitMs) {
      await sleep(pollIntervalMs)
      if (!isContentJobRunning(projectId, 'extracted-items')) {
        reDone = true
        break
      }
    }
    if (!reDone) {
      console.error('   FAIL: re-generation did not complete within timeout')
      process.exit(1)
    }
    console.log('   Re-generation completed')

    console.log('\n14. Cleaning up...')
    await deleteMediaProject(secondProjectId)
    console.log('   Deleted second project')
    await deleteMediaProject(projectId)
    console.log('   Deleted first project')

    console.log('\nAll content job runner checks passed.')
  } catch (err) {
    console.error('Content job runner check failed:', err)
    if (projectId) {
      await deleteMediaProject(projectId).catch(() => {})
    }
    if (secondProjectId) {
      await deleteMediaProject(secondProjectId).catch(() => {})
    }
    process.exit(1)
  }
}

check()