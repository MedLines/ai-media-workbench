import { describe, expect, it } from 'vitest'
import { getWorkbenchCapabilities } from './workbench-capabilities'

describe('getWorkbenchCapabilities', () => {
  it('allows demo Q&A without project mutations when read-only', () => {
    expect(
      getWorkbenchCapabilities({ runtimeMode: 'demo', readOnly: true }),
    ).toEqual({
      canAskQuestions: true,
      canMutateProject: false,
    })
  })

  it('blocks Q&A and mutations for read-only local projects', () => {
    expect(
      getWorkbenchCapabilities({ runtimeMode: 'local', readOnly: true }),
    ).toEqual({
      canAskQuestions: false,
      canMutateProject: false,
    })
  })

  it('allows Q&A and mutations for editable local projects', () => {
    expect(
      getWorkbenchCapabilities({ runtimeMode: 'local', readOnly: false }),
    ).toEqual({
      canAskQuestions: true,
      canMutateProject: true,
    })
  })
})
