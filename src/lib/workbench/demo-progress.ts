import type { JobState } from '@/lib/workbench/types'

export type DemoStage =
  | 'idle'
  | 'uploading'
  | 'converting'
  | 'transcribing'
  | 'indexing'
  | 'completed'

export interface DemoProgressStep {
  stage: DemoStage
  label: string
}

export const DEMO_PROGRESS_STEPS: DemoProgressStep[] = [
  { stage: 'uploading', label: 'Upload received' },
  { stage: 'converting', label: 'Audio normalized' },
  { stage: 'transcribing', label: 'Transcribing' },
  { stage: 'indexing', label: 'Indexing transcript' },
  { stage: 'completed', label: 'Ready for Q&A' },
]

const STAGE_DURATION_MS: Record<DemoStage, number> = {
  idle: 0,
  uploading: 800,
  converting: 1200,
  transcribing: 2000,
  indexing: 1000,
  completed: 0,
}

export function runDemoProgress(
  onStateChange: (state: JobState) => void,
  onComplete: () => void,
): () => void {
  let cancelled = false
  const stages: DemoStage[] = ['uploading', 'converting', 'transcribing', 'indexing']

  const runStage = (index: number) => {
    if (cancelled) return

    if (index >= stages.length) {
      onStateChange({ status: 'completed', progress: 100 })
      onComplete()
      return
    }

    const stage = stages[index]
    const duration = STAGE_DURATION_MS[stage]
    const startProgress = index === 0 ? 0 : Math.round((index / stages.length) * 100)
    const endProgress = Math.round(((index + 1) / stages.length) * 100)

    const statusMap: Record<string, JobState> = {
      uploading: { status: 'uploading', progress: startProgress },
      converting: { status: 'converting', progress: startProgress },
      transcribing: { status: 'transcribing', progress: startProgress },
      indexing: { status: 'transcribing', progress: startProgress },
    }

    onStateChange(statusMap[stage] ?? { status: 'uploading', progress: startProgress })

    const steps = 10
    const stepDuration = duration / steps
    let step = 0

    const interval = setInterval(() => {
      if (cancelled) {
        clearInterval(interval)
        return
      }

      step++
      const progress = Math.round(startProgress + ((endProgress - startProgress) * step) / steps)

      const inProgressState: Record<string, JobState> = {
        uploading: { status: 'uploading', progress },
        converting: { status: 'converting', progress },
        transcribing: { status: 'transcribing', progress },
        indexing: { status: 'transcribing', progress },
      }

      onStateChange(inProgressState[stage] ?? { status: 'uploading', progress })

      if (step >= steps) {
        clearInterval(interval)
        runStage(index + 1)
      }
    }, stepDuration)

    return interval
  }

  runStage(0)

  return () => {
    cancelled = true
  }
}