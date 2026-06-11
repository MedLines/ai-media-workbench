// SPIKE / THROWAWAY — plan 009 durable job queue spike. Do not import from production code.
// Child-process worker: claims jobs until none remain or maxClaims reached.

import { setTimeout as sleep } from 'node:timers/promises'
import { completeJob, tryClaimJob } from './claim'
import { openSpikeDb } from './spike-db'

interface WorkerMessage {
  claimerId: string
  leaseMs: number
  workMs: number
  maxClaims: number
}

async function runWorker(config: WorkerMessage): Promise<void> {
  const db = openSpikeDb()
  const claimed: string[] = []

  for (let i = 0; i < config.maxClaims; i += 1) {
    const jobId = tryClaimJob(db, config.claimerId, config.leaseMs)
    if (!jobId) break
    claimed.push(jobId)
    await sleep(config.workMs)
    completeJob(db, jobId)
  }

  db.close()
  process.stdout.write(JSON.stringify({ claimerId: config.claimerId, claimed, count: claimed.length }))
}

const raw = process.argv[2]
if (!raw) {
  process.stderr.write('missing worker config JSON\n')
  process.exit(1)
}

runWorker(JSON.parse(raw) as WorkerMessage).catch((err) => {
  process.stderr.write(String(err))
  process.exit(1)
})
