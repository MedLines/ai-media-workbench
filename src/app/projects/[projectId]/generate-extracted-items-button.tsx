'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { generateExtractedItemsAction } from './actions'

interface GenerateExtractedItemsButtonProps {
  projectId: string
  initialCount: number
}

export function GenerateExtractedItemsButton({ projectId, initialCount }: GenerateExtractedItemsButtonProps) {
  const router = useRouter()
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const targetCountRef = useRef(initialCount)

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [])

  const startPolling = useCallback(() => {
    if (pollRef.current) return
    const targetCount = targetCountRef.current

    const poll = async () => {
      try {
        const res = await fetch(`/projects/${projectId}/status`)
        if (!res.ok) return
        const data = await res.json()
        if (data.extractedItemCount > targetCount) {
          setIsRunning(false)
          stopPolling()
          router.refresh()
        }
      } catch {
        // retry on next interval
      }
    }

    poll()
    pollRef.current = setInterval(poll, 1500)
  }, [projectId, router, stopPolling])

  useEffect(() => {
    return () => stopPolling()
  }, [stopPolling])

  const handleGenerate = useCallback(async () => {
    setError(null)
    setIsRunning(true)
    const result = await generateExtractedItemsAction(projectId)
    if (!result.success) {
      setError(result.error)
      setIsRunning(false)
      return
    }
    startPolling()
  }, [projectId, startPolling])

  return (
    <div>
      <button
        onClick={handleGenerate}
        disabled={isRunning}
        className="bg-blue-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {isRunning ? 'Generating items...' : 'Generate extracted items'}
      </button>
      {error && (
        <p className="text-red-600 text-sm mt-2">{error}</p>
      )}
    </div>
  )
}