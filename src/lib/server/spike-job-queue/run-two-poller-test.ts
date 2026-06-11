// SPIKE / THROWAWAY — plan 009 durable job queue spike. Do not import from production code.

import { spawn } from 'node:child_process'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import {
  completeJob,
  countByStatus,
  DEFAULT_LEASE_MS,
  insertPendingJobs,
  tryClaimJob,
} from './claim'
import { getSpikeDbPath, openSpikeDb, resetSpikeSchema } from './spike-db'

const WORKER_SCRIPT = path.join(process.cwd(), 'src/lib/server/spike-job-queue/poller-worker.ts')

interface WorkerResult {
  claimerId: string
  claimed: string[]
  count: number
}

function runWorkerProcess(config: {
  claimerId: string
  leaseMs: number
  workMs: number
  maxClaims: number
}): Promise<WorkerResult> {
  return new Promise((resolve, reject) => {
    const child = spawn('pnpm', ['tsx', WORKER_SCRIPT, JSON.stringify(config)], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk)
    })
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk)
    })
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`worker ${config.claimerId} exited ${code}: ${stderr}`))
        return
      }
      try {
        resolve(JSON.parse(stdout.trim()) as WorkerResult)
      } catch {
        reject(new Error(`worker ${config.claimerId} bad JSON: ${stdout} ${stderr}`))
      }
    })
  })
}

function assertNoDoubleClaims(results: WorkerResult[]): void {
  const seen = new Set<string>()
  for (const result of results) {
    for (const jobId of result.claimed) {
      if (seen.has(jobId)) {
        throw new Error(`double claim detected for ${jobId}`)
      }
      seen.add(jobId)
    }
  }
}

async function testInProcessContention(): Promise<void> {
  console.log('\n=== Test A: in-process dual-connection contention (10 jobs) ===')
  const db1 = openSpikeDb()
  resetSpikeSchema(db1)
  insertPendingJobs(db1, 10, 'job-a')
  db1.close()

  const dbA = openSpikeDb()
  const dbB = openSpikeDb()
  const claimedA: string[] = []
  const claimedB: string[] = []

  for (let round = 0; round < 20; round += 1) {
    const fromA = tryClaimJob(dbA, 'poller-a', DEFAULT_LEASE_MS)
    if (fromA) {
      claimedA.push(fromA)
      completeJob(dbA, fromA)
    }
    const fromB = tryClaimJob(dbB, 'poller-b', DEFAULT_LEASE_MS)
    if (fromB) {
      claimedB.push(fromB)
      completeJob(dbB, fromB)
    }
  }

  dbA.close()
  dbB.close()

  const verifyDb = openSpikeDb()
  const counts = countByStatus(verifyDb)
  verifyDb.close()

  assertNoDoubleClaims([
    { claimerId: 'poller-a', claimed: claimedA, count: claimedA.length },
    { claimerId: 'poller-b', claimed: claimedB, count: claimedB.length },
  ])

  const totalClaimed = claimedA.length + claimedB.length
  console.log(`  poller-a claimed: ${claimedA.length}, poller-b claimed: ${claimedB.length}`)
  console.log(`  status counts: ${JSON.stringify(counts)}`)

  if (totalClaimed !== 10 || counts.completed !== 10) {
    throw new Error(`expected 10 unique completions, got claimed=${totalClaimed} counts=${JSON.stringify(counts)}`)
  }
  console.log('  PASS: exactly-once claiming across two WAL connections')
}

async function testTwoProcessPollers(): Promise<void> {
  console.log('\n=== Test B: two child processes on shared WAL db (12 jobs) ===')
  const db = openSpikeDb()
  resetSpikeSchema(db)
  insertPendingJobs(db, 12, 'job-b')
  db.close()

  const [resultA, resultB] = await Promise.all([
    runWorkerProcess({ claimerId: 'worker-a', leaseMs: DEFAULT_LEASE_MS, workMs: 25, maxClaims: 20 }),
    runWorkerProcess({ claimerId: 'worker-b', leaseMs: DEFAULT_LEASE_MS, workMs: 25, maxClaims: 20 }),
  ])

  assertNoDoubleClaims([resultA, resultB])
  const verifyDb = openSpikeDb()
  const counts = countByStatus(verifyDb)
  verifyDb.close()

  const total = resultA.count + resultB.count
  console.log(`  worker-a: ${resultA.count} jobs, worker-b: ${resultB.count} jobs`)
  console.log(`  status counts: ${JSON.stringify(counts)}`)
  console.log(`  spike db: ${getSpikeDbPath()}`)

  if (total !== 12 || counts.completed !== 12) {
    throw new Error(`expected 12 completions, got total=${total} counts=${JSON.stringify(counts)}`)
  }
  console.log('  PASS: two-process WAL polling with no double claims')
}

async function testLeaseReclaim(): Promise<void> {
  console.log('\n=== Test C: lease expiry reclaim after abandoned claim ===')
  const db = openSpikeDb()
  resetSpikeSchema(db)
  insertPendingJobs(db, 1, 'job-c')
  db.close()

  const ownerDb = openSpikeDb()
  const jobId = tryClaimJob(ownerDb, 'abandoned-poller', 500)
  if (!jobId) throw new Error('expected initial claim to succeed')
  ownerDb.close()

  await sleep(650)

  const survivorDb = openSpikeDb()
  const reclaimed = tryClaimJob(survivorDb, 'survivor-poller', DEFAULT_LEASE_MS)
  if (reclaimed !== jobId) {
    survivorDb.close()
    throw new Error(`expected survivor to reclaim ${jobId}, got ${reclaimed}`)
  }
  completeJob(survivorDb, jobId)
  const counts = countByStatus(survivorDb)
  survivorDb.close()

  console.log(`  reclaimed job: ${reclaimed}`)
  console.log(`  status counts: ${JSON.stringify(counts)}`)
  if (counts.completed !== 1) {
    throw new Error(`expected 1 completed job after reclaim, got ${JSON.stringify(counts)}`)
  }
  console.log('  PASS: stale lease reclaimed by second poller')
}

async function main(): Promise<void> {
  console.log('Plan 009 spike: durable job queue claim/lease prototype')
  await testInProcessContention()
  await testTwoProcessPollers()
  await testLeaseReclaim()
  console.log('\nAll spike tests passed.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
