import { createLocalMediaProject } from './create-local-media-project'
import { runFakeLocalJobPipeline } from './run-local-job-pipeline'
import { deleteProjectMediaDirectory } from './local-media-storage'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { db } from '@/db/index'
import { mediaProjects } from '@/db/schema'
import { eq } from 'drizzle-orm'

async function check() {
  console.log('Testing fake local job pipeline\n')

  let projectId: string | undefined

  try {
    console.log('1. Creating temp local project...')
    const result = await createLocalMediaProject({
      title: 'Pipeline Test Project',
      originalFileName: 'pipeline-test.mp3',
      fileData: Buffer.from('fake audio for pipeline test'),
    })
    projectId = result.projectId
    console.log('   Created:', projectId)

    console.log('2. Running fake job pipeline (no delay)...')
    const pipelineResult = await runFakeLocalJobPipeline(projectId, { delayMs: 0 })

    if (!pipelineResult.success) {
      console.error('   FAIL: pipeline returned error:', pipelineResult.error)
      process.exit(1)
    }
    console.log('   Pipeline result:', pipelineResult.success ? 'success' : 'failure')
    console.log('   Final state:', JSON.stringify(pipelineResult.finalState))

    console.log('3. Verifying final project state in DB...')
    const project = await getMediaProjectById(projectId)
    if (!project) {
      console.error('   FAIL: project not found in DB')
      process.exit(1)
    }
    const jobState = project.jobState
    if (jobState.status !== 'completed' || ('progress' in jobState && jobState.progress !== 100)) {
      console.error('   FAIL: expected completed/100, got:', JSON.stringify(jobState))
      process.exit(1)
    }
    console.log('   jobState.status:', jobState.status)
    console.log('   jobState.progress:', 'progress' in jobState ? jobState.progress : 'N/A')

    console.log('4. Verifying transcript segments...')
    if (project.transcript.length === 0) {
      console.error('   FAIL: expected transcript segments, got 0')
      process.exit(1)
    }
    console.log('   Transcript count:', project.transcript.length)

    const firstSeg = project.transcript[0]
    if (firstSeg.text !== 'Welcome to this episode of the show.') {
      console.error('   FAIL: unexpected first segment text:', firstSeg.text)
      process.exit(1)
    }
    if (firstSeg.startMs !== 0 || firstSeg.endMs !== 3500) {
      console.error('   FAIL: unexpected first segment timestamps:', firstSeg.startMs, firstSeg.endMs)
      process.exit(1)
    }
    console.log('   First segment:', firstSeg.text, `${firstSeg.startMs}-${firstSeg.endMs}ms`, firstSeg.speaker ?? '(no speaker)')

    const secondSeg = project.transcript[1]
    if (secondSeg.speaker !== 'Host') {
      console.error('   FAIL: expected second segment speaker to be Host, got:', secondSeg.speaker)
      process.exit(1)
    }
    console.log('   Second segment:', secondSeg.text, `${secondSeg.startMs}-${secondSeg.endMs}ms`, secondSeg.speaker)

    console.log('\n5. Cleaning up...')
    await db.delete(mediaProjects).where(eq(mediaProjects.id, projectId))
    console.log('   Deleted DB row:', projectId)
    deleteProjectMediaDirectory(projectId)
    console.log('   Deleted media directory:', projectId)

    console.log('\nAll job pipeline checks passed.')
  } catch (err) {
    console.error('Job pipeline check failed:', err)
    if (projectId) {
      await db.delete(mediaProjects).where(eq(mediaProjects.id, projectId)).catch(() => {})
      deleteProjectMediaDirectory(projectId)
    }
    process.exit(1)
  }
}

check()