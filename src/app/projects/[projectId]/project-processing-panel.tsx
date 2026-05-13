'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { startFakeProcessing } from './actions'
import type { JobState, JobStatus } from '@/lib/workbench/types'
import type { RuntimeMode } from '@/lib/workbench/types'

const ACTIVE_STATUSES: JobStatus[] = ['uploading', 'converting', 'transcribing', 'indexing']
const TERMINAL_STATUSES: JobStatus[] = ['completed', 'error']

const STATUS_LABELS: Record<JobStatus, string> = {
  idle: 'Not started',
  uploading: 'Uploading',
  converting: 'Converting',
  transcribing: 'Transcribing',
  indexing: 'Indexing',
  completed: 'Completed',
  error: 'Error',
}

interface ProjectProcessingPanelProps {
  projectId: string
  initialJobState: JobState
  runtimeMode: RuntimeMode
}

export function ProjectProcessingPanel({
  projectId,
  initialJobState,
  runtimeMode,
}: ProjectProcessingPanelProps) {
  const router = useRouter()
  const [jobState, setJobState] = useState<JobState>(initialJobState)
  const [isStarting, setIsStarting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const isActive = ACTIVE_STATUSES.includes(jobState.status) || isStarting
  const isTerminal = TERMINAL_STATUSES.includes(jobState.status)
  const showStartButton = runtimeMode === 'local' && jobState.status === 'idle' && !isStarting

  const startPolling = useCallback(() => {
    if (pollingRef.current) return

    const poll = async () => {
      try {
        const res = await fetch(`/projects/${projectId}/status`)
        if (!res.ok) return
        const data = await res.json()
        setJobState(data.jobState)
        setActionError(null)

        if (TERMINAL_STATUSES.includes(data.jobState.status)) {
          if (pollingRef.current) {
            clearInterval(pollingRef.current)
            pollingRef.current = null
          }
          router.refresh()
        }
      } catch {
        // retry on next interval
      }
    }

    poll()
    pollingRef.current = setInterval(poll, 1000)
  }, [projectId, router])

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
      pollingRef.current = null
    }
  }, [])

  useEffect(() => {
    if (isActive) {
      startPolling()
    } else {
      stopPolling()
    }
    return stopPolling
  }, [isActive, startPolling, stopPolling])

  useEffect(() => {
    return () => stopPolling()
  }, [stopPolling])

  const handleStart = useCallback(async () => {
    setIsStarting(true)
    setActionError(null)
    try {
      const result = await startFakeProcessing(projectId)
      if (result.success) {
        setJobState({ status: 'converting', progress: 20 })
      } else if (result.error === 'Processing is already running for this project') {
        setJobState({ status: 'converting', progress: 20 })
      } else {
        setActionError(result.error)
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Processing failed')
    } finally {
      setIsStarting(false)
    }
  }, [projectId])

  return (
    <div className="border rounded p-4 space-y-3">
      <div className="flex justify-between text-sm">
        <span className="text-gray-500">Status</span>
        <span>{STATUS_LABELS[jobState.status]}</span>
      </div>

      {jobState.progress > 0 && (
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 rounded-full h-2 transition-all duration-500"
            style={{ width: `${jobState.progress}%` }}
          />
        </div>
      )}

      {'error' in jobState && jobState.error && (
        <p className="text-red-600 text-sm">Error: {jobState.error}</p>
      )}

      {actionError && (
        <p className="text-red-600 text-sm">{actionError}</p>
      )}

      {showStartButton && (
        <button
          onClick={handleStart}
          className="bg-blue-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          Start processing
        </button>
      )}

      {isActive && !isTerminal && (
        <p className="text-sm text-gray-500">Processing...</p>
      )}
    </div>
  )
}