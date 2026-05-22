'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { generateChaptersAction } from './actions'

const POLL_INTERVAL_MS = 1500
const POLL_TIMEOUT_MS = 120000
const STALE_RUNNING_MS = 10 * 60 * 1000

interface GenerateChaptersButtonProps {
  projectId: string
  initialCount: number
  initialLatestCreatedAt: string | null
}

export function GenerateChaptersButton({ projectId, initialCount, initialLatestCreatedAt }: GenerateChaptersButtonProps) {
  const router = useRouter()
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pollStartRef = useRef<number | null>(null)
  const baselineRef = useRef({ count: initialCount, createdAt: initialLatestCreatedAt })

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    pollStartRef.current = null
  }, [])

  const startPolling = useCallback(() => {
    if (pollRef.current) return
    const { count: baselineCount, createdAt: baselineCreatedAt } = baselineRef.current
    pollStartRef.current = Date.now()

    const poll = async () => {
      try {
        if (pollStartRef.current !== null && Date.now() - pollStartRef.current > POLL_TIMEOUT_MS) {
          setError('Chapter generation timed out while waiting for completion. Please try again.')
          setIsRunning(false)
          stopPolling()
          return
        }

        const res = await fetch(`/projects/${projectId}/status`)
        if (!res.ok) return
        const data = await res.json()

        const chapterJob = data.contentGeneration?.chapters
        if (chapterJob?.status === 'running') {
          setIsRunning(true)
          if (chapterJob.startedAt) {
            const startedAt = Date.parse(chapterJob.startedAt)
            if (!isNaN(startedAt) && Date.now() - startedAt > STALE_RUNNING_MS) {
              setError('This job appears stuck. Try again or restart the dev server.')
              setIsRunning(false)
              stopPolling()
              return
            }
          }
        }

        if (chapterJob?.status === 'failed') {
          setError(chapterJob.error ?? 'Chapter generation failed.')
          setIsRunning(false)
          stopPolling()
          return
        }

        const countIncreased = data.chapterCount > baselineCount
        const timestampChanged = baselineCreatedAt === null
          ? data.latestChapterCreatedAt !== null
          : data.latestChapterCreatedAt !== null && data.latestChapterCreatedAt !== baselineCreatedAt

        if (chapterJob?.status === 'succeeded' && !(countIncreased || timestampChanged)) {
          setError('Chapter generation finished but no new chapters were saved. Check logs and try again.')
          setIsRunning(false)
          stopPolling()
          return
        }

        if (countIncreased || timestampChanged) {
          setIsRunning(false)
          stopPolling()
          router.refresh()
        }
      } catch {
        // retry on next interval
      }
    }

    poll()
    pollRef.current = setInterval(poll, POLL_INTERVAL_MS)
  }, [projectId, router, stopPolling])

  useEffect(() => {
    return () => stopPolling()
  }, [stopPolling])

  const handleGenerate = useCallback(async () => {
    setError(null)
    setIsRunning(true)
    baselineRef.current = { count: initialCount, createdAt: initialLatestCreatedAt }
    const result = await generateChaptersAction(projectId)
    if (!result.success) {
      setError(result.error)
      setIsRunning(false)
      return
    }
    startPolling()
  }, [projectId, initialCount, initialLatestCreatedAt, startPolling])

  return (
    <div>
      <button
        onClick={handleGenerate}
        disabled={isRunning}
        className="w-full h-7 rounded-control border border-border bg-surface-raised px-3 text-[10px] font-semibold text-text-button transition-colors hover:border-accent hover:text-accent active:scale-[0.98] disabled:opacity-50 whitespace-nowrap flex items-center justify-center"
      >
        {isRunning ? 'Generating...' : (initialCount > 0 ? 'Regenerate chapters' : 'Generate chapters')}
      </button>
      {error && (
        <p className="mt-1.5 text-[10px] text-red-400">{error}</p>
      )}
    </div>
  )
}
