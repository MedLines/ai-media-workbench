import { createProjectMediaDirectory, saveProjectSourceMedia, deleteProjectMediaDirectory, getProjectMediaPath } from './local-media-storage'

async function check() {
  const testProjectId = 'test-storage-check'

  try {
    console.log('Testing local media storage helpers\n')

    // Test 1: createProjectMediaDirectory
    console.log('1. Creating project media directory...')
    const dir = createProjectMediaDirectory(testProjectId)
    console.log('   Created:', dir)

    // Test 2: saveProjectSourceMedia
    console.log('2. Saving source media file...')
    const testBuffer = Buffer.from('fake audio data for storage check')
    const storedPath = saveProjectSourceMedia({
      projectId: testProjectId,
      fileName: 'test-recording.mp3',
      data: testBuffer,
    })
    console.log('   Stored path:', storedPath)

    // Test 3: getProjectMediaPath (no file system side effects)
    console.log('3. Getting media path (no write)...')
    const mediaPath = getProjectMediaPath(testProjectId, 'episode-12.mp3')
    console.log('   Computed path:', mediaPath)

    // Test 4: save with special characters in filename
    console.log('4. Saving file with special characters in name...')
    const specialPath = saveProjectSourceMedia({
      projectId: testProjectId,
      fileName: 'my podcast episode #5 (2024).wav',
      data: Buffer.from('special chars test'),
    })
    console.log('   Stored path:', specialPath)

    // Test 5: path traversal in filename is neutralized by basename + sanitize
    console.log('5. Testing path traversal in filename is neutralized...')
    const traversedPath = saveProjectSourceMedia({
      projectId: testProjectId,
      fileName: '../../../etc/passwd.mp3',
      data: Buffer.from('neutralized'),
    })
    // path.basename strips the directory portion, sanitizeFileName cleans the stem
    // Result should be something like "passwd.mp3" in the project source dir
    if (traversedPath.includes('..')) {
      console.error('   FAIL: path traversal not neutralized:', traversedPath)
      process.exit(1)
    }
    console.log('   Neutralized to:', traversedPath)

    // Test 6: invalid extension rejection
    console.log('6. Testing invalid extension rejection...')
    try {
      saveProjectSourceMedia({
        projectId: testProjectId,
        fileName: 'malware.exe',
        data: Buffer.from('bad'),
      })
      console.error('   FAIL: invalid extension was not rejected')
      process.exit(1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('not allowed')) {
        console.log('   Correctly rejected:', msg)
      } else {
        throw err
      }
    }

    // Test 7: invalid project id rejection
    console.log('7. Testing invalid project id rejection...')
    try {
      createProjectMediaDirectory('../etc')
      console.error('   FAIL: invalid project id was not rejected')
      process.exit(1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('Invalid project id')) {
        console.log('   Correctly rejected:', msg)
      } else {
        throw err
      }
    }

    // Cleanup
    console.log('\n8. Cleaning up test directory...')
    deleteProjectMediaDirectory(testProjectId)
    console.log('   Deleted:', testProjectId)

    console.log('\nAll storage checks passed.')
  } catch (err) {
    console.error('Storage check failed:', err)
    deleteProjectMediaDirectory(testProjectId)
    process.exit(1)
  }
}

check()