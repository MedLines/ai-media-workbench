import { describe, expect, it } from 'vitest'
import { DEMO_SEED_COMMAND, demoRouteMetadata } from './demo-route-contract'

describe('demo route metadata', () => {
  it('uses a demo-specific title', () => {
    expect(demoRouteMetadata.title).toContain('Demo')
  })

  it('describes the local seeded workbench without hosted deployment claims', () => {
    expect(demoRouteMetadata.description.toLowerCase()).toMatch(/workbench|demo/)
    expect(demoRouteMetadata.description.toLowerCase()).not.toMatch(/hosted|deploy/)
  })
})

describe('demo setup guidance copy', () => {
  it('includes the seed command', () => {
    expect(DEMO_SEED_COMMAND).toBe('pnpm db:seed')
  })
})
