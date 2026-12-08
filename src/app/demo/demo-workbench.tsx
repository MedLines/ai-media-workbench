'use client'

import { ProjectWorkbench } from '@/app/projects/[projectId]/project-workbench'
import type { LocalQaSource } from '@/app/projects/[projectId]/ask-question-panel'
import { sampleProject } from '@/data/sample-project'
import waveform from '@/data/laser-demo-waveform.json'
import { answerDemoQuestion, DEMO_OPENING_MESSAGES, DEMO_SUGGESTED_QUESTIONS } from '@/lib/demo/scripted-qa'

/** The sample video ships in public/, so the demo plays without the local media route. */
export const DEMO_MEDIA_SRC = '/How_a_Laser_Works.webm'

const localQa: LocalQaSource = {
  answer: answerDemoQuestion,
  suggestedQuestions: DEMO_SUGGESTED_QUESTIONS,
  note: 'Demo answers are pre-written and cite the transcript. The full app answers with your own model.',
}

/**
 * The demo runs entirely in the browser: the sample project's data is bundled, the video comes from
 * public/, and questions get pre-written answers. Nothing here needs a database, ffmpeg or an API key,
 * so the page deploys as static HTML.
 */
export function DemoWorkbench() {
  return (
    <ProjectWorkbench
      projectId={sampleProject.id}
      segments={sampleProject.transcript}
      extractedItems={sampleProject.extractedItems}
      chapters={sampleProject.chapters}
      qaMessages={DEMO_OPENING_MESSAGES}
      mediaSrc={DEMO_MEDIA_SRC}
      mediaKind="video"
      initialJobState={sampleProject.jobState}
      runtimeMode="demo"
      initialLatestExtractedItemCreatedAt={null}
      initialLatestChapterCreatedAt={null}
      waveform={waveform}
      readOnly
      canExportClips={false}
      localQa={localQa}
    />
  )
}
