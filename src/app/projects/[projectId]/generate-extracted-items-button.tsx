'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { generateExtractedItemsAction } from './actions'

const POLL_INTERVAL_MS = 1500
const POLL_TIMEOUT_MS = 120000
const STALE_RUNNING_MS = 10 * 60 * 1000

interface GenerateExtractedItemsButtonProps {
  projectId: string
  initialCount: number
  initialLatestCreatedAt: string | null
}

export function GenerateExtractedItemsButton({ projectId, initialCount, initialLatestCreatedAt }: GenerateExtractedItemsButtonProps) {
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
          setError('Extracted item generation timed out while waiting for completion. Please try again.')
          setIsRunning(false)
          stopPolling()
          return
        }

        const res = await fetch(`/projects/${projectId}/status`)
        if (!res.ok) return
        const data = await res.json()

        const itemJob = data.contentGeneration?.extractedItems
        if (itemJob?.status === 'running') {
          setIsRunning(true)
          if (itemJob.startedAt) {
            const startedAt = Date.parse(itemJob.startedAt)
            if (!isNaN(startedAt) && Date.now() - startedAt > STALE_RUNNING_MS) {
              setError('This job appears stuck. Try again or restart the dev server.')
              setIsRunning(false)
              stopPolling()
              return
            }
          }
        }

        if (itemJob?.status === 'failed') {
          setError(itemJob.error ?? 'Extracted item generation failed.')
          setIsRunning(false)
          stopPolling()
          return
        }

        const countIncreased = data.extractedItemCount > baselineCount
        const timestampChanged = baselineCreatedAt === null
          ? data.latestExtractedItemCreatedAt !== null
          : data.latestExtractedItemCreatedAt !== null && data.latestExtractedItemCreatedAt !== baselineCreatedAt

        if (itemJob?.status === 'succeeded' && !(countIncreased || timestampChanged)) {
          setError('Extracted item generation finished but no new items were saved. Check logs and try again.')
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
    const result = await generateExtractedItemsAction(projectId)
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
        className="w-full h-[35px] rounded-[8px] border border-[#222222] bg-[#121212] px-3 text-[10px] font-semibold text-[#c5c5c5] transition-colors hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.98] disabled:opacity-50 whitespace-nowrap flex items-center justify-center"
      >
        {isRunning ? 'Generating...' : (initialCount > 0 ? 'Regenerate extracts' : 'Generate extracts')}
      </button>
      {error && (
        <p className="mt-1.5 text-[10px] text-red-400">{error}</p>
      )}
    </div>
  )
}
