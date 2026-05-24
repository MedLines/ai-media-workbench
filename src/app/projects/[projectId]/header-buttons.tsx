'use client'

import { useButtonDials } from './button-dials'
import { ExportDropdown } from './export-dropdown'
import { DeleteProjectButton } from './delete-project-button'
import { GenerateExtractedItemsButton } from './generate-extracted-items-button'
import { GenerateChaptersButton } from './generate-chapters-button'
import { ProjectProcessingPanel } from './project-processing-panel'
import type { JobState, RuntimeMode } from '@/lib/workbench/types'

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
      <ProjectProcessingPanel
        projectId={projectId}
        initialJobState={jobState}
        runtimeMode={runtimeMode}
        compact
        mode="actions"
        exportDials={buttonDials.exportBtn}
      />
      {hasTranscript && <ExportDropdown projectId={projectId} hasTranscript={hasTranscript} buttonDials={buttonDials.exportBtn} />}
      <DeleteProjectButton projectId={projectId} projectTitle={projectTitle} compact buttonDials={buttonDials.deleteProject} />
    </div>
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