import { describe, expect, it } from 'vitest'
import { demoRouteMetadata } from './demo-route-contract'

describe('demo route metadata', () => {
  it('uses a demo-specific title', () => {
    expect(demoRouteMetadata.title).toContain('Demo')
  })

  it('describes the workbench without hosted deployment claims', () => {
    expect(demoRouteMetadata.description.toLowerCase()).toMatch(/workbench|demo/)
    expect(demoRouteMetadata.description.toLowerCase()).not.toMatch(/hosted|deploy/)
  })
})
