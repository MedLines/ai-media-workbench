'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { StructuredAnswer } from '@/lib/workbench/types'
import type { StreamingAnswerSnapshot, StreamingDraftBlock } from '@/lib/client/parse-streaming-answer'
import { AnimatedSourcesSection, QaBlockView } from './answer-blocks'
import type { ButtonDials } from './button-dials'

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-2 py-0.5" aria-live="polite" aria-busy="true">
      <Loader2 className="h-3 w-3 animate-spin text-accent" />
      <span className="text-text-muted">Thinking</span>
    </div>
  )
}

function DraftBlockContent({ block }: { block: StreamingDraftBlock }) {
  if (block.kind === 'list') {
    const items = block.items ?? []
    const draftItem = block.isComplete ? null : block.text
    return (
      <ul className="list-disc space-y-1 pl-4">
        {items.map((item, index) => (
          <li key={index} className="leading-relaxed">
            {item}
          </li>
        ))}
        {draftItem !== null && (
          <li className="leading-relaxed">
            {draftItem}
            {!block.isComplete && <span className="qa-stream-caret ml-px text-accent">▍</span>}
          </li>
        )}
      </ul>
    )
  }

  if (block.kind === 'quote') {
    return (
      <blockquote className="border-l-2 border-accent pl-2.5 italic text-text-secondary">
        <p className="leading-relaxed">
          {block.text}
          {!block.isComplete && <span className="qa-stream-caret ml-px not-italic text-accent">▍</span>}
        </p>
        {block.attribution && (
          <footer className="mt-1 text-[10px] not-italic text-text-muted">— {block.attribution}</footer>
        )}
      </blockquote>
    )
  }

  return (
    <p className="leading-relaxed">
      {block.text}
      {!block.isComplete && <span className="qa-stream-caret ml-px text-accent">▍</span>}
    </p>
  )
}

function StreamingBlock({
  block,
  isNew,
}: {
  block: StreamingDraftBlock
  isNew: boolean
}) {
  const shouldReduceMotion = useReducedMotion()

  if (shouldReduceMotion) {
    return <DraftBlockContent block={block} />
  }

  return (
    <motion.div
      initial={isNew ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: EASE_OUT }}
    >
      <DraftBlockContent block={block} />
    </motion.div>
  )
}

export function StreamingAnswerView({
  snapshot,
  finalAnswer,
  projectId,
  onCitationClick,
  citationDials,
  onCitationsEntranceComplete,
}: {
  snapshot: StreamingAnswerSnapshot
  finalAnswer: StructuredAnswer | null
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
  onCitationsEntranceComplete?: () => void
}) {
  const blockCountRef = useRef(0)
  const [newBlockIndex, setNewBlockIndex] = useState<number | null>(null)

  useEffect(() => {
    if (finalAnswer) return
    if (snapshot.blocks.length > blockCountRef.current) {
      setNewBlockIndex(snapshot.blocks.length - 1)
      blockCountRef.current = snapshot.blocks.length
    }
  }, [snapshot.blocks.length, finalAnswer])

  useEffect(() => {
    if (newBlockIndex === null) return
    const timer = window.setTimeout(() => setNewBlockIndex(null), 360)
    return () => window.clearTimeout(timer)
  }, [newBlockIndex])

  if (finalAnswer) {
    return (
      <div className="space-y-3" aria-live="polite">
        {finalAnswer.blocks.map((block, index) => (
          <div key={index}>
            <QaBlockView block={block} />
          </div>
        ))}
        <AnimatedSourcesSection
          content={finalAnswer}
          projectId={projectId}
          onCitationClick={onCitationClick}
          citationDials={citationDials}
          onEntranceComplete={onCitationsEntranceComplete}
        />
      </div>
    )
  }

  if (!snapshot.hasStarted) {
    return <ThinkingIndicator />
  }

  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      {snapshot.blocks.map((block, index) => (
        <StreamingBlock
          key={index}
          block={block}
          isNew={index === newBlockIndex}
        />
      ))}
    </div>
  )
}
