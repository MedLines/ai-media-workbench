import fs from 'node:fs'
import path from 'node:path'
import { createLocalMediaProject } from './create-local-media-project'
import { deleteProjectMediaDirectory } from './local-media-storage'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { db } from '@/db/index'
import { mediaProjects } from '@/db/schema'
import { eq } from 'drizzle-orm'

async function check() {
  console.log('Testing create local media project service\n')

  try {
    // Test 1: create a local project
    console.log('1. Creating local media project...')
    const result = await createLocalMediaProject({
      title: 'Test Project',
      description: 'A test project for verification',
      originalFileName: 'my-podcast-episode.mp3',
      fileData: Buffer.from('fake mp3 audio data for testing'),
      durationMs: 300000,
    })
    console.log('   Project ID:', result.projectId)
    console.log('   Media path:', result.mediaPath)

    // Test 2: verify DB row exists
    console.log('2. Verifying DB project row...')
    const project = await getMediaProjectById(result.projectId)
    if (!project) {
      console.error('   FAIL: project not found in DB')
      process.exit(1)
    }
    console.log('   Title:', project.title)
    console.log('   Description:', project.description)

    // Test 3: verify runtimeMode is local
    console.log('3. Verifying runtimeMode...')
    if (project.runtimeMode !== 'local') {
      console.error('   FAIL: runtimeMode is', project.runtimeMode, 'expected "local"')
      process.exit(1)
    }
    console.log('   runtimeMode:', project.runtimeMode)

    // Test 4: verify jobState is valid
    console.log('4. Verifying jobState...')
    const jobState = project.jobState
    if (jobState.status !== 'idle' || jobState.progress !== 0) {
      console.error('   FAIL: jobState is', JSON.stringify(jobState), 'expected idle/0')
      process.exit(1)
    }
    console.log('   jobState:', JSON.stringify(jobState))

    // Test 5: verify saved file exists
    console.log('5. Verifying saved file exists...')
    const absolutePath = path.join(process.cwd(), result.mediaPath)
    if (!fs.existsSync(absolutePath)) {
      console.error('   FAIL: file not found at', absolutePath)
      process.exit(1)
    }
    const fileContent = fs.readFileSync(absolutePath)
    const originalData = Buffer.from('fake mp3 audio data for testing')
    if (!fileContent.equals(originalData)) {
      console.error('   FAIL: file content does not match')
      process.exit(1)
    }
    console.log('   File exists at:', result.mediaPath)
    console.log('   File size:', fileContent.length, 'bytes')

    // Cleanup
    console.log('\n6. Cleaning up...')
    await db.delete(mediaProjects).where(eq(mediaProjects.id, result.projectId))
    console.log('   Deleted DB row:', result.projectId)
    deleteProjectMediaDirectory(result.projectId)
    console.log('   Deleted media directory:', result.projectId)

    console.log('\nAll project creation checks passed.')
  } catch (err) {
    console.error('Project creation check failed:', err)
    process.exit(1)
  }
}

check()