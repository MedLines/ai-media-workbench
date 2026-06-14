import { describe, expect, it } from 'vitest'
import { shouldIncludeInUserProjectList } from './list-media-projects'

describe('shouldIncludeInUserProjectList', () => {
  it('includes local projects in the user-facing list', () => {
    expect(shouldIncludeInUserProjectList('local')).toBe(true)
  })

  it('excludes demo runtime projects from the user-facing list', () => {
    expect(shouldIncludeInUserProjectList('demo')).toBe(false)
  })
})
