import { createLocalMediaProject } from './create-local-media-project'
import { deleteLocalMediaProject } from './delete-local-media-project'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import fs from 'node:fs'
import path from 'node:path'

async function check() {
  console.log('Testing delete local media project\n')

  const originalFiles = fs.readdirSync(path.join(process.cwd(), 'data', 'projects'))

  let projectId: string | undefined

  try {
    console.log('1. Creating a local project to delete...')
    const createResult = await createLocalMediaProject({
      title: 'Delete Test Project',
      originalFileName: 'delete-test.mp3',
      fileData: Buffer.from('fake audio for delete test'),
    })
    projectId = createResult.projectId
    console.log('   Created:', projectId)

    console.log('2. Adding transcript segments...')
    await replaceProjectTranscriptSegments(projectId, [
      { text: 'Segment one for delete test.', startMs: 0, endMs: 3000 },
      { text: 'Segment two for delete test.', startMs: 3000, endMs: 6000, speaker: 'Host' },
    ])
    const withSegments = await getMediaProjectById(projectId)
    if (!withSegments) {
      console.error('   FAIL: project not found after adding segments')
      process.exit(1)
    }
    console.log('   Segments:', withSegments.transcript.length)

    console.log('3. Verifying media directory exists...')
    const mediaDir = path.join(process.cwd(), 'data', 'projects', projectId)
    if (!fs.existsSync(mediaDir)) {
      console.error('   FAIL: media directory does not exist at', mediaDir)
      process.exit(1)
    }
    console.log('   Media directory exists:', mediaDir)

    console.log('4. Verifying project is in DB...')
    const beforeDelete = await getMediaProjectById(projectId)
    if (!beforeDelete) {
      console.error('   FAIL: project not found before delete')
      process.exit(1)
    }
    console.log('   Project found:', beforeDelete.title)

    console.log('5. Deleting the project...')
    const deleteResult = await deleteLocalMediaProject(projectId)
    if (!deleteResult.success) {
      console.error('   FAIL: delete returned error:', deleteResult.error)
      process.exit(1)
    }
    console.log('   Delete result:', deleteResult.success)

    console.log('6. Verifying project is gone from DB...')
    const afterDelete = await getMediaProjectById(projectId)
    if (afterDelete !== null) {
      console.error('   FAIL: project still found in DB after delete')
      process.exit(1)
    }
    console.log('   Project gone from DB as expected')

    console.log('7. Verifying media directory is gone...')
    if (fs.existsSync(mediaDir)) {
      console.error('   FAIL: media directory still exists at', mediaDir)
      process.exit(1)
    }
    console.log('   Media directory removed as expected')

    console.log('8. Testing delete of nonexistent project...')
    const missingResult = await deleteLocalMediaProject('proj-nonexistent-00000000')
    if (missingResult.success) {
      console.error('   FAIL: delete of nonexistent project should fail')
      process.exit(1)
    }
    console.log('   Correctly rejected:', missingResult.error)

    console.log('9. Verifying no leftover project directories...')
    const currentFiles = fs.readdirSync(path.join(process.cwd(), 'data', 'projects'))
    if (currentFiles.length !== originalFiles.length) {
      console.error('   FAIL: project directories changed unexpectedly')
      console.error('   Before:', originalFiles)
      console.error('   After:', currentFiles)
      process.exit(1)
    }
    console.log('   Project directories unchanged as expected')

    console.log('\nAll delete local media project checks passed.')
  } catch (err) {
    console.error('Delete check failed:', err)
    process.exit(1)
  }
}

check()