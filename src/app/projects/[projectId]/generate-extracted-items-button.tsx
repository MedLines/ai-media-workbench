'use client'

import { useState, useEffect, useRef, useCallback, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Layers } from 'lucide-react'
import { generateExtractedItemsAction } from './actions'
import type { ButtonDials } from './button-dials'

const POLL_INTERVAL_MS = 1500
const POLL_TIMEOUT_MS = 120000
const STALE_RUNNING_MS = 10 * 60 * 1000

interface GenerateExtractedItemsButtonProps {
  projectId: string
  initialCount: number
  initialLatestCreatedAt: string | null
  buttonDials: ButtonDials['generateExtracts']
  onGenerationComplete?: () => void | Promise<void>
}

export function GenerateExtractedItemsButton({ projectId, initialCount, initialLatestCreatedAt, buttonDials, onGenerationComplete }: GenerateExtractedItemsButtonProps) {
  const router = useRouter()
  const [, startTransition] = useTransition()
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
          stopPolling()
          try {
            await onGenerationComplete?.()
          } finally {
            setIsRunning(false)
            startTransition(() => {
              router.refresh()
            })
          }
        }
      } catch {
        // retry on next interval
      }
    }

    poll()
    pollRef.current = setInterval(poll, POLL_INTERVAL_MS)
  }, [projectId, router, stopPolling, onGenerationComplete, startTransition])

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
        className="w-full flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold transition-colors disabled:opacity-50"
        style={{
          height: buttonDials.height,
          borderRadius: parseFloat(buttonDials.borderRadius) || 0,
          boxShadow: `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.borderColor}`,
          backgroundColor: buttonDials.bgColor,
          color: buttonDials.textColor,
          fontSize: buttonDials.fontSize,
          paddingLeft: 12,
          paddingRight: 12,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.hoverBorderColor}`
          e.currentTarget.style.backgroundColor = buttonDials.hoverBgColor
          e.currentTarget.style.color = buttonDials.hoverTextColor
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.borderColor}`
          e.currentTarget.style.backgroundColor = buttonDials.bgColor
          e.currentTarget.style.color = buttonDials.textColor
        }}
      >
        {isRunning ? 'Generating...' : <><Layers className="h-3.5 w-3.5" />{initialCount > 0 ? 'Regenerate extracts' : 'Generate extracts'}</>}
      </button>
      {error && (
        <p className="mt-1.5 text-[10px] text-red-400">{error}</p>
      )}
    </div>
  )
}
