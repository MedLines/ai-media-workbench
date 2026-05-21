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
  compact?: boolean
  mode?: 'full' | 'status' | 'actions'
}

export function ProjectProcessingPanel({
  projectId,
  initialJobState,
  runtimeMode,
  compact = false,
  mode = 'full',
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

  const statusPill = (
    <span className={`inline-flex h-5 items-center rounded-full border px-2 text-[10px] font-semibold tracking-wide transition-colors ${
      jobState.status === 'completed' 
        ? 'border-[#1f6f42]/40 bg-[#07150d] text-[#34d06c]' 
        : jobState.status === 'error'
          ? 'border-[#7c2929]/40 bg-[#1f0a0a] text-[#ff6b6b]'
          : 'border-[#222222] bg-[#121212] text-[#a5a5a5]'
    }`}>
      {STATUS_LABELS[jobState.status]} {isActive && !isTerminal && `(${jobState.progress ?? 0}%)`}
    </span>
  )

  const actionButtons = (
    <>
      {showStartButton && (
        <button
          onClick={handleStart}
          disabled={isStarting}
          className="inline-flex h-7 items-center justify-center gap-1.5 rounded-full border border-[#222222] bg-[#121212] px-3.5 text-xs font-medium text-[#c5c5c5] transition-colors hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.98] disabled:opacity-50"
        >
          {isStarting ? 'Starting...' : 'Start'}
        </button>
      )}

      {showReprocessButton && (
        <button
          onClick={handleStart}
          disabled={isStarting}
          className="inline-flex h-7 items-center justify-center gap-1.5 rounded-[8px] border border-[#222222] bg-[#121212] px-3.5 text-xs font-medium text-[#c5c5c5] transition-colors hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.98] disabled:opacity-50"
        >
          {isStarting ? 'Starting...' : 'Reprocess'}
        </button>
      )}
    </>
  )

  const progressBar = isActive && !isTerminal ? (
    <div className="w-16 rounded-full bg-[#151515] p-0.5">
      <div className="h-1 rounded-full bg-[#101010]">
        <div
          className="h-1 rounded-full bg-[#ff6a1a] transition-[width] duration-500 ease-out"
          style={{ width: `${jobState.progress}%` }}
        />
      </div>
    </div>
  ) : null

  const errorDisplay = actionError ? (
    <span className="text-[10px] text-red-400 max-w-[120px] truncate" title={actionError}>
      {actionError}
    </span>
  ) : null

  if (compact && mode === 'status') {
    return (
      <div className="flex items-center gap-2">
        {statusPill}
        {progressBar}
        {errorDisplay}
      </div>
    )
  }

  if (compact && mode === 'actions') {
    return (
      <div className="flex items-center gap-2">
        {actionButtons}
        {progressBar}
        {errorDisplay}
      </div>
    )
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        {statusPill}
        {actionButtons}
        {progressBar}
        {errorDisplay}
      </div>
    )
  }

  return (
    <div className="space-y-3 rounded-[18px] border border-[#303236] bg-[#090909] p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#707070]">Mode</p>
          <p className="mt-1 text-sm font-medium text-[#f5f5f5]">{runtimeMode}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#707070]">Complete</p>
          <p className="mt-1 text-sm font-medium tabular-nums text-[#f5f5f5]">{jobState.progress ?? 0}%</p>
        </div>
      </div>

      <div className="rounded-full bg-[#151515] p-1">
        <div className="h-2 rounded-full bg-[#101010]">
          <div
            className="h-2 rounded-full bg-[#d6d6d6] transition-[width] duration-500 ease-out"
            style={{ width: `${jobState.progress}%` }}
          />
        </div>
      </div>

      <div className="rounded-[14px] border border-[#202020] bg-[#111111] px-3 py-2">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-[#7f7f7f]">Status</span>
          <span className="text-[#f5f5f5]">{STATUS_LABELS[jobState.status]}</span>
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
          className="w-full rounded-[14px] border border-[#303236] bg-[#151515] px-4 py-2.5 text-sm font-medium text-[#d0d0d0] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96] disabled:opacity-50"
        >
          Start processing
        </button>
      )}

      {showReprocessButton && (
        <button
          onClick={handleStart}
          className="w-full rounded-[14px] border border-[#303236] bg-[#151515] px-4 py-2.5 text-sm font-medium text-[#d0d0d0] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96] disabled:opacity-50"
        >
          Reprocess
        </button>
      )}

      {isActive && !isTerminal && (
        <p className="text-sm text-[#7f7f7f]">Processing...</p>
      )}
    </div>
  )
}
