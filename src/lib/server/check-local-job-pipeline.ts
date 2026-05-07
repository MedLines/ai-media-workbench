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
    // Step 1: create a temp project
    console.log('1. Creating temp local project...')
    const result = await createLocalMediaProject({
      title: 'Pipeline Test Project',
      originalFileName: 'pipeline-test.mp3',
      fileData: Buffer.from('fake audio for pipeline test'),
    })
    projectId = result.projectId
    console.log('   Created:', projectId)

    // Step 2: run the fake pipeline with no delay
    console.log('2. Running fake job pipeline (no delay)...')
    const pipelineResult = await runFakeLocalJobPipeline(projectId, { delayMs: 0 })

    if (!pipelineResult.success) {
      console.error('   FAIL: pipeline returned error:', pipelineResult.error)
      process.exit(1)
    }
    console.log('   Pipeline result:', pipelineResult.success ? 'success' : 'failure')
    console.log('   Final state:', JSON.stringify(pipelineResult.finalState))

    // Step 3: verify final project state in DB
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

    // Cleanup
    console.log('\n4. Cleaning up...')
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