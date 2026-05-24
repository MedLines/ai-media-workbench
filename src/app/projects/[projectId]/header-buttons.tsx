'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { useButtonDials } from './button-dials'
import { ExportDropdown } from './export-dropdown'
import { DeleteProjectButton } from './delete-project-button'
import { GenerateExtractedItemsButton } from './generate-extracted-items-button'
import { GenerateChaptersButton } from './generate-chapters-button'
import { startFakeProcessing } from './actions'
import type { JobState, RuntimeMode } from '@/lib/workbench/types'
import type { ButtonDials } from './button-dials'

const ACTIVE_STATUSES: JobState['status'][] = ['uploading', 'converting', 'transcribing', 'indexing']

export function HeaderButtons({ projectId, projectTitle, hasTranscript, jobState, runtimeMode }: {
  projectId: string
  projectTitle: string
  hasTranscript: boolean
  jobState: JobState
  runtimeMode: RuntimeMode
}) {
  const buttonDials = useButtonDials()

  return (
    <div className="flex items-center gap-3">
      {hasTranscript && runtimeMode === 'local' && (
        <HeaderReprocessButton
          projectId={projectId}
          jobState={jobState}
          buttonDials={buttonDials.exportBtn}
        />
      )}
      {hasTranscript && <ExportDropdown projectId={projectId} hasTranscript={hasTranscript} buttonDials={buttonDials.exportBtn} />}
      <DeleteProjectButton projectId={projectId} projectTitle={projectTitle} compact buttonDials={buttonDials.deleteProject} />
    </div>
  )
}

function HeaderReprocessButton({
  projectId,
  jobState,
  buttonDials,
}: {
  projectId: string
  jobState: JobState
  buttonDials: ButtonDials['exportBtn']
}) {
  const router = useRouter()
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [startedJobState, setStartedJobState] = useState<JobState | null>(null)
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const effectiveJobState = startedJobState ?? jobState
  const isProcessing = ACTIVE_STATUSES.includes(effectiveJobState.status) || isStarting

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
      pollingRef.current = null
    }
  }, [])

  const startPolling = useCallback(() => {
    if (pollingRef.current) return

    const poll = async () => {
      try {
        const res = await fetch(`/projects/${projectId}/status`)
        if (!res.ok) return
        const data = await res.json()
        setStartedJobState(data.jobState)
        setError(null)

        if (!ACTIVE_STATUSES.includes(data.jobState.status)) {
          setStartedJobState(null)
          stopPolling()
          router.refresh()
        }
      } catch {
        // Retry on the next interval.
      }
    }

    poll()
    pollingRef.current = setInterval(poll, 1000)
  }, [projectId, router, stopPolling])

  useEffect(() => {
    if (ACTIVE_STATUSES.includes(effectiveJobState.status)) {
      startPolling()
    } else {
      stopPolling()
    }

    return stopPolling
  }, [effectiveJobState.status, startPolling, stopPolling])

  async function handleReprocess() {
    setIsStarting(true)
    setError(null)
    try {
      const result = await startFakeProcessing(projectId)
      if (!result.success && result.error !== 'Processing is already running for this project') {
        setError(result.error)
        setIsStarting(false)
        return
      }
      setStartedJobState({ status: 'converting', progress: 20 })
      setIsStarting(false)
      startPolling()
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start processing')
      setIsStarting(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleReprocess}
      disabled={isProcessing}
      title={error ?? undefined}
      aria-label={error ? `Reprocess failed: ${error}` : 'Reprocess project'}
      className="inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      style={{
        height: buttonDials.height,
        borderRadius: parseFloat(buttonDials.borderRadius) || 0,
        boxShadow: `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${error ? '#7f1d1d' : buttonDials.borderColor}`,
        backgroundColor: error ? '#2c0707' : buttonDials.bgColor,
        color: error ? '#fca5a5' : buttonDials.textColor,
        fontSize: buttonDials.fontSize,
        paddingLeft: 14,
        paddingRight: 14,
      }}
      onMouseEnter={(e) => {
        if (isProcessing) return
        e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.hoverBorderColor}`
        e.currentTarget.style.backgroundColor = buttonDials.hoverBgColor
        e.currentTarget.style.color = buttonDials.hoverTextColor
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${error ? '#7f1d1d' : buttonDials.borderColor}`
        e.currentTarget.style.backgroundColor = error ? '#2c0707' : buttonDials.bgColor
        e.currentTarget.style.color = error ? '#fca5a5' : buttonDials.textColor
      }}
    >
      <RefreshCw className={`h-3.5 w-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
      <span>{isProcessing ? 'Processing...' : 'Reprocess'}</span>
    </button>
  )
}

export function SidebarButtons({ projectId, extractedItemCount, latestExtractedItemCreatedAt, chapterCount, latestChapterCreatedAt }: {
  projectId: string
  extractedItemCount: number
  latestExtractedItemCreatedAt: string | null
  chapterCount: number
  latestChapterCreatedAt: string | null
}) {
  const buttonDials = useButtonDials()

  return (
    <div className="space-y-2">
      <GenerateExtractedItemsButton
        projectId={projectId}
        initialCount={extractedItemCount}
        initialLatestCreatedAt={latestExtractedItemCreatedAt}
        buttonDials={buttonDials.generateExtracts}
      />
      <GenerateChaptersButton
        projectId={projectId}
        initialCount={chapterCount}
        initialLatestCreatedAt={latestChapterCreatedAt}
        buttonDials={buttonDials.generateChapters}
      />
      <DeleteProjectButton projectId={projectId} projectTitle="" buttonDials={buttonDials.deleteProject} />
    </div>
  )
}
