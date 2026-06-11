import { describe, expect, it } from 'vitest'
import { parseJobState } from './parse-job-state'

const IDLE = { status: 'idle' as const, progress: 0 }

describe('parseJobState', () => {
  it.each([
    ['valid running state', '{"status":"transcribing","progress":55}', { status: 'transcribing', progress: 55 }],
    ['malformed JSON', 'not json', IDLE],
    ['empty string', '', IDLE],
    ['unknown status', '{"status":"exploding","progress":50}', IDLE],
    [
      'error status with both fields',
      '{"status":"error","error":"boom","progress":40}',
      { status: 'error', error: 'boom', progress: 40 },
    ],
    ['error status missing error string', '{"status":"error","progress":40}', IDLE],
    ['idle with nonzero progress', '{"status":"idle","progress":50}', IDLE],
    [
      'completed with wrong progress',
      '{"status":"completed","progress":42}',
      { status: 'completed', progress: 100 },
    ],
    ['completed with no progress field', '{"status":"completed"}', { status: 'completed', progress: 100 }],
    ['JSON array', '[1,2]', IDLE],
  ])('%s', (_label, input, expected) => {
    expect(parseJobState(input)).toEqual(expected)
  })
})
