'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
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
  const showReprocessButton = runtimeMode === 'local' && (jobState.status === 'completed' || jobState.status === 'error') && !isStarting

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
    <div className="space-y-3 rounded-[12px] border border-border-muted bg-surface-deep p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-text-dim">Mode</p>
          <p className="mt-1 text-sm font-medium text-text-primary">{runtimeMode}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-text-dim">Complete</p>
          <p className="mt-1 text-sm font-medium tabular-nums text-text-primary">{jobState.progress ?? 0}%</p>
        </div>
      </div>

      <div className="rounded-full bg-surface-hover p-1">
        <div className="h-2 rounded-full bg-surface-deep">
          <div
            className="h-2 rounded-full bg-[#d6d6d6] transition-[width] duration-500 ease-out"
            style={{ width: `${jobState.progress}%` }}
          />
        </div>
      </div>

      <div className="rounded-[8px] border border-border-strong bg-surface-active px-3 py-2">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-text-dim">Status</span>
          <span className="text-text-primary">{STATUS_LABELS[jobState.status]}</span>
        </div>
      </div>

      {'error' in jobState && jobState.error && (
        <p className="text-sm text-red-400">Error: {jobState.error}</p>
      )}

      {actionError && (
        <p className="text-sm text-red-400">{actionError}</p>
      )}

      {showStartButton && (
        <button
          onClick={handleStart}
          className="w-full rounded-[8px] border border-border-muted bg-surface-hover px-4 py-2.5 text-sm font-medium text-text-button transition-[border-color,color] duration-150 hover:border-accent hover:text-accent active:scale-[0.96] disabled:opacity-50"
        >
          Start processing
        </button>
      )}

      {showReprocessButton && (
        <button
          onClick={handleStart}
          className="w-full rounded-[8px] border border-border-muted bg-surface-hover px-4 py-2.5 text-sm font-medium text-text-button transition-[border-color,color] duration-150 hover:border-accent hover:text-accent active:scale-[0.96] disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4 mr-1.5" />
          Reprocess
        </button>
      )}

      {isActive && !isTerminal && (
        <p className="text-sm text-text-dim">Processing...</p>
      )}
    </div>
  )
}
