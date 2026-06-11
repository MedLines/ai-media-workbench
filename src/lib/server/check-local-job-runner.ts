import { startProjectProcessingJob, isProjectProcessing } from '@/lib/server/local-job-runner'
import { createLocalMediaProject } from './create-local-media-project'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { createMediaProject, updateMediaProjectJobState } from '@/db/queries/update-media-project'
import { deleteMediaProject } from '@/db/queries/delete-media-project'
import { db, sqlite } from '@/db/index'
import { mediaProjects } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { deleteProjectMediaDirectory } from './local-media-storage'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function check() {
  console.log('Testing local job runner\n')

  let projectId: string | undefined

  try {
    console.log('1. Creating temp local project...')
    const result = await createLocalMediaProject({
      title: 'Job Runner Test Project',
      originalFileName: 'runner-test.mp3',
      fileData: Buffer.from('fake audio for runner test'),
    })
    projectId = result.projectId
    console.log('   Created:', projectId)

    console.log('\n2. Starting processing job...')
    const startResult = await startProjectProcessingJob(projectId)
    if (!startResult.success) {
      console.error('   FAIL: startProjectProcessingJob returned error:', startResult.error)
      process.exit(1)
    }
    console.log('   Job started successfully (returned immediately)')

    console.log('\n3. Verifying duplicate start is rejected...')
    const dupResult = await startProjectProcessingJob(projectId)
    if (dupResult.success) {
      console.error('   FAIL: duplicate start should have been rejected')
      process.exit(1)
    }
    console.log('   Duplicate correctly rejected:', dupResult.error)

    console.log('\n4. Verifying isProjectProcessing returns true...')
    if (!isProjectProcessing(projectId)) {
      console.error('   FAIL: expected project to be marked as processing')
      process.exit(1)
    }
    console.log('   isProjectProcessing correctly returns true')

    console.log('\n5. Polling until job completes (max 15s)...')
    let completed = false
    const maxWaitMs = 15_000
    const pollIntervalMs = 500
    const startTime = Date.now()

    while (Date.now() - startTime < maxWaitMs) {
      await sleep(pollIntervalMs)
      const project = await getMediaProjectById(projectId)
      if (!project) {
        console.error('   FAIL: project disappeared during processing')
        process.exit(1)
      }
      if (project.jobState.status === 'completed') {
        completed = true
        break
      }
      if (project.jobState.status === 'error') {
        console.error('   FAIL: job ended with error:', 'error' in project.jobState ? project.jobState.error : 'unknown')
        process.exit(1)
      }
    }

    if (!completed) {
      console.error('   FAIL: job did not complete within timeout')
      process.exit(1)
    }
    console.log('   Job completed successfully')

    console.log('\n6. Verifying transcript segments exist...')
    const finishedProject = await getMediaProjectById(projectId)
    if (!finishedProject) {
      console.error('   FAIL: project not found after completion')
      process.exit(1)
    }
    if (finishedProject.transcript.length === 0) {
      console.error('   FAIL: expected transcript segments, got 0')
      process.exit(1)
    }
    console.log('   Transcript count:', finishedProject.transcript.length)

    console.log('\n7. Verifying running map was cleaned up...')
    await sleep(100)
    if (isProjectProcessing(projectId)) {
      console.error('   FAIL: project still marked as processing after completion')
      process.exit(1)
    }
    console.log('   Running map cleaned up correctly')

    console.log('\n8. Verifying a completed project can start processing again...')
    const restartResult = await startProjectProcessingJob(projectId)
    if (!restartResult.success) {
      console.error('   FAIL: should be able to restart processing after completion')
      process.exit(1)
    }
    console.log('   Restart accepted')

    console.log('\n9. Waiting for re-process to complete...')
    let reCompleted = false
    const reStartTime = Date.now()
    while (Date.now() - reStartTime < maxWaitMs) {
      await sleep(pollIntervalMs)
      const project = await getMediaProjectById(projectId)
      if (project && project.jobState.status === 'completed') {
        reCompleted = true
        break
      }
    }
    if (!reCompleted) {
      console.error('   FAIL: re-processing did not complete within timeout')
      process.exit(1)
    }
    console.log('   Re-processing completed successfully')

    console.log('\n10. Verifying persisted fresh active job blocks start (empty in-memory guard)...')
    const persistProjectId = `proj-persist-gate-${Date.now()}`
    await createMediaProject({
      id: persistProjectId,
      title: 'Persist Gate Test',
      runtimeMode: 'local',
      jobState: { status: 'idle', progress: 0 },
    })
    await updateMediaProjectJobState(persistProjectId, { status: 'transcribing', progress: 55 })
    const freshBlock = await startProjectProcessingJob(persistProjectId)
    if (freshBlock.success) {
      console.error('   FAIL: expected fresh persisted active job to block start')
      process.exit(1)
    }
    if (freshBlock.error !== 'Processing is already running for this project') {
      console.error('   FAIL: unexpected error message:', freshBlock.error)
      process.exit(1)
    }
    console.log('   Fresh persisted active job blocked start:', freshBlock.error)

    console.log('\n11. Verifying stale persisted active job is reclaimed...')
    const staleProjectId = `proj-stale-reclaim-${Date.now()}`
    await createMediaProject({
      id: staleProjectId,
      title: 'Stale Reclaim Test',
      runtimeMode: 'local',
      jobState: { status: 'idle', progress: 0 },
    })
    await updateMediaProjectJobState(staleProjectId, { status: 'transcribing', progress: 55 })
    const staleSeconds = Math.floor(Date.now() / 1000) - 20 * 60
    sqlite.prepare('UPDATE media_projects SET updated_at = ? WHERE id = ?').run(staleSeconds, staleProjectId)
    const staleStart = await startProjectProcessingJob(staleProjectId)
    if (!staleStart.success) {
      console.error('   FAIL: expected stale persisted job to be reclaimed, got:', staleStart.error)
      process.exit(1)
    }
    console.log('   Stale persisted job reclaimed and started')

    let staleCompleted = false
    const staleStartTime = Date.now()
    while (Date.now() - staleStartTime < maxWaitMs) {
      await sleep(pollIntervalMs)
      const staleProject = await getMediaProjectById(staleProjectId)
      if (staleProject?.jobState.status === 'completed') {
        staleCompleted = true
        break
      }
    }
    if (!staleCompleted) {
      console.error('   FAIL: reclaimed stale job did not complete within timeout')
      process.exit(1)
    }
    console.log('   Reclaimed stale job completed successfully')

    await deleteMediaProject(persistProjectId)
    await deleteMediaProject(staleProjectId)
    console.log('   Cleaned up persist-gate test projects')

    console.log('\n12. Cleaning up...')
    await db.delete(mediaProjects).where(eq(mediaProjects.id, projectId))
    console.log('   Deleted DB row:', projectId)
    deleteProjectMediaDirectory(projectId)
    console.log('   Deleted media directory:', projectId)

    console.log('\nAll local job runner checks passed.')
  } catch (err) {
    console.error('Job runner check failed:', err)
    if (projectId) {
      await db.delete(mediaProjects).where(eq(mediaProjects.id, projectId)).catch(() => {})
      deleteProjectMediaDirectory(projectId)
    }
    process.exit(1)
  }
}

check()
