'use client'

import { useState, useCallback } from 'react'
import type { JobState } from '@/lib/workbench/types'
import type { DemoStage } from '@/lib/workbench/demo-progress'
import { DEMO_PROGRESS_STEPS, runDemoProgress } from '@/lib/workbench/demo-progress'

interface UploadSimulatorProps {
  onComplete: () => void
}

const stageIndex = (stage: DemoStage): number =>
  DEMO_PROGRESS_STEPS.findIndex((s) => s.stage === stage)

export function UploadSimulator({ onComplete }: UploadSimulatorProps) {
  const [jobState, setJobState] = useState<JobState>({ status: 'idle' })
  const [started, setStarted] = useState(false)

  const runningStage = jobState.status === 'uploading' || jobState.status === 'converting' || jobState.status === 'transcribing' || jobState.status === 'indexing'
    ? jobState.status as DemoStage
    : null

  const currentStepIndex = runningStage
    ? stageIndex(runningStage)
    : jobState.status === 'completed'
      ? DEMO_PROGRESS_STEPS.length - 1
      : -1

  const progress = 'progress' in jobState ? jobState.progress : 0

  const handleStart = useCallback(() => {
    setStarted(true)
    const cancel = runDemoProgress(
      (state) => setJobState(state),
      onComplete,
    )
    return cancel
  }, [onComplete])

  if (jobState.status === 'completed') {
    return null
  }

  return (
    <div className="flex flex-col items-center justify-center gap-8 py-24">
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
        AI-Media Workbench
      </h1>
      <p className="max-w-md text-center text-zinc-600 dark:text-zinc-400">
        Try the demo with a sample podcast episode. The progress below simulates
        the local media pipeline: upload, conversion, transcription, and indexing.
      </p>

      {!started && (
        <button
          type="button"
          onClick={handleStart}
          className="rounded-lg bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          Try sample media
        </button>
      )}

      {started && (
        <div className="w-full max-w-sm">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {runningStage ? DEMO_PROGRESS_STEPS[currentStepIndex]?.label : 'Processing...'}
            </span>
            <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
              {progress}%
            </span>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-zinc-900 transition-all duration-300 dark:bg-zinc-50"
              style={{ width: `${progress}%` }}
            />
          </div>

          <ol className="mt-4 space-y-1">
            {DEMO_PROGRESS_STEPS.map((step, i) => {
              const isComplete = i < currentStepIndex
              const isActive = i === currentStepIndex
              return (
                <li
                  key={step.stage}
                  className={`flex items-center gap-2 text-sm ${
                    isComplete
                      ? 'text-zinc-500 dark:text-zinc-400'
                      : isActive
                        ? 'font-medium text-zinc-900 dark:text-zinc-100'
                        : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  <span className="w-4 text-center">
                    {isComplete ? '✓' : isActive ? '→' : '·'}
                  </span>
                  {step.label}
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </div>
  )
}