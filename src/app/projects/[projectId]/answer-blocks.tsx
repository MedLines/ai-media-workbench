'use client'

import type { AssistantQaContent, QaBlock, SourceCitation } from '@/lib/workbench/types'
import { getAssistantQaCitations } from '@/lib/workbench/flatten-assistant-content'
import { formatTime } from '@/lib/workbench/format-time'
import { Play, Scissors } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ButtonDials } from './button-dials'
import { useCanExportClips } from './clip-export-context'

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
const STAGGER_S = 0.11

export type AnimateEntranceMode = false | 'full' | 'citations'

const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: STAGGER_S, delayChildren: 0.04 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.34, ease: EASE_OUT },
  },
}

function clipHref(projectId: string, startMs: number, endMs: number): string {
  return `/projects/${projectId}/clip?startMs=${startMs}&endMs=${endMs}`
}

function isStructuredAnswer(
  content: AssistantQaContent,
): content is Extract<AssistantQaContent, { kind: 'blocks' }> {
  return typeof content === 'object' && content !== null && 'kind' in content && content.kind === 'blocks'
}

function isAnswerBlock(content: AssistantQaContent): content is Extract<AssistantQaContent, { text: string }> {
  return typeof content === 'object' && content !== null && 'text' in content && !('kind' in content)
}

function MotionItem({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const shouldReduceMotion = useReducedMotion()
  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>
  }
  return (
    <motion.div className={className} variants={itemVariants}>
      {children}
    </motion.div>
  )
}

function AnimatedShell({
  animateEntrance,
  onEntranceComplete,
  children,
  className,
}: {
  animateEntrance: AnimateEntranceMode
  onEntranceComplete?: () => void
  children: React.ReactNode
  className?: string
}) {
  const shouldReduceMotion = useReducedMotion()
  const shouldAnimate = animateEntrance === 'full'

  if (!shouldAnimate || shouldReduceMotion) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      onAnimationComplete={onEntranceComplete}
    >
      {children}
    </motion.div>
  )
}

function CitationRow({
  range,
  projectId,
  onCitationClick,
  citationDials,
}: {
  range: SourceCitation['ranges'][number]
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
}) {
  const canExportClips = useCanExportClips()
  return (
    <div className="flex gap-1.5">
      <button
        type="button"
        onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
        className="flex-1 flex items-center justify-center gap-1 px-2 py-1 font-semibold transition-[box-shadow,background-color,color]"
        style={{
          backgroundColor: citationDials.bgColor,
          boxShadow: `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`,
          color: citationDials.textColor,
          fontSize: citationDials.fontSize,
          borderRadius: parseFloat(citationDials.borderRadius) || 0,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.hoverBorderColor}`
          e.currentTarget.style.backgroundColor = citationDials.hoverBgColor
          e.currentTarget.style.color = citationDials.hoverTextColor
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`
          e.currentTarget.style.backgroundColor = citationDials.bgColor
          e.currentTarget.style.color = citationDials.textColor
        }}
        title="Play source"
      >
        <Play className="h-[10px] w-[10px]" />
        {formatTime(range.startMs)}
      </button>
      {canExportClips && (
        <a
          href={clipHref(projectId, range.startMs, range.endMs)}
          download
          className="flex-1 flex items-center justify-center gap-1 px-2 py-1 font-semibold transition-[box-shadow,background-color,color]"
          style={{
            backgroundColor: citationDials.bgColor,
            boxShadow: `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`,
            color: citationDials.textColor,
            fontSize: citationDials.fontSize,
            borderRadius: parseFloat(citationDials.borderRadius) || 0,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.hoverBorderColor}`
            e.currentTarget.style.backgroundColor = citationDials.hoverBgColor
            e.currentTarget.style.color = citationDials.hoverTextColor
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`
            e.currentTarget.style.backgroundColor = citationDials.bgColor
            e.currentTarget.style.color = citationDials.textColor
          }}
          title="Download clip"
        >
          <Scissors className="h-[10px] w-[10px]" />
          Clip
        </a>
      )}
    </div>
  )
}

function CitationGrid({
  citations,
  projectId,
  onCitationClick,
  citationDials,
  showDivider = true,
  animateEntrance = false,
}: {
  citations: SourceCitation
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
  showDivider?: boolean
  animateEntrance?: boolean
}) {
  const shouldReduceMotion = useReducedMotion()

  if (citations.ranges.length === 0) return null

  const gridClassName =
    showDivider
      ? 'mt-1 grid grid-cols-1 gap-2 border-t border-border-subtle pt-2.5 @sm/sidebar:grid-cols-2'
      : 'grid grid-cols-1 gap-2 @sm/sidebar:grid-cols-2'

  const rows = citations.ranges.map((range, index) => (
    <CitationRow
      key={`${range.segmentId}-${index}`}
      range={range}
      projectId={projectId}
      onCitationClick={onCitationClick}
      citationDials={citationDials}
    />
  ))

  if (!animateEntrance || shouldReduceMotion) {
    return <div className={gridClassName}>{rows}</div>
  }

  return (
    <motion.div
      className={gridClassName}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {citations.ranges.map((range, index) => (
        <motion.div key={`${range.segmentId}-${index}`} variants={itemVariants}>
          <CitationRow
            range={range}
            projectId={projectId}
            onCitationClick={onCitationClick}
            citationDials={citationDials}
          />
        </motion.div>
      ))}
    </motion.div>
  )
}

function BlockContent({ block }: { block: QaBlock }) {
  if (block.kind === 'paragraph') {
    return <p className="leading-relaxed">{block.text}</p>
  }

  if (block.kind === 'quote') {
    return (
      <blockquote className="border-l-2 border-accent pl-2.5 italic text-text-secondary">
        <p>{block.text}</p>
        {block.attribution && (
          <footer className="mt-1 text-[10px] not-italic text-text-muted">— {block.attribution}</footer>
        )}
      </blockquote>
    )
  }

  return (
    <ul className="list-disc space-y-1 pl-4">
      {block.items.map((item, itemIndex) => (
        <li key={itemIndex} className="leading-relaxed">
          {item}
        </li>
      ))}
    </ul>
  )
}

export function QaBlockView({ block }: { block: QaBlock }) {
  return <BlockContent block={block} />
}

export function AnimatedSourcesSection({
  content,
  projectId,
  onCitationClick,
  citationDials,
  onEntranceComplete,
}: {
  content: Extract<AssistantQaContent, { kind: 'blocks' }>
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
  onEntranceComplete?: () => void
}) {
  const citations = getAssistantQaCitations(content)
  const shouldReduceMotion = useReducedMotion()

  if (citations.ranges.length === 0) return null

  if (shouldReduceMotion) {
    return (
      <div>
        <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-text-muted">Sources</p>
        <CitationGrid
          citations={citations}
          projectId={projectId}
          onCitationClick={onCitationClick}
          citationDials={citationDials}
          showDivider={false}
        />
      </div>
    )
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      onAnimationComplete={onEntranceComplete}
    >
      <MotionItem>
        <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-text-muted">Sources</p>
      </MotionItem>
      <CitationGrid
        citations={citations}
        projectId={projectId}
        onCitationClick={onCitationClick}
        citationDials={citationDials}
        showDivider={false}
        animateEntrance
      />
    </motion.div>
  )
}

function StructuredBlocks({
  content,
  projectId,
  onCitationClick,
  citationDials,
  animateEntrance,
  onEntranceComplete,
}: {
  content: Extract<AssistantQaContent, { kind: 'blocks' }>
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
  animateEntrance: AnimateEntranceMode
  onEntranceComplete?: () => void
}) {
  const citations = getAssistantQaCitations(content)
  const shouldReduceMotion = useReducedMotion()
  const animateBlocks = animateEntrance === 'full'
  const animateCitations = animateEntrance === 'full' || animateEntrance === 'citations'

  if (!animateBlocks && !animateCitations) {
    return (
      <div className="space-y-3">
        {content.blocks.map((block, index) => (
          <div key={index}>
            <BlockContent block={block} />
          </div>
        ))}
        {citations.ranges.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-text-muted">Sources</p>
            <CitationGrid
              citations={citations}
              projectId={projectId}
              onCitationClick={onCitationClick}
              citationDials={citationDials}
              showDivider={false}
            />
          </div>
        )}
      </div>
    )
  }

  if (shouldReduceMotion) {
    return (
      <div className="space-y-3">
        {content.blocks.map((block, index) => (
          <div key={index}>
            <BlockContent block={block} />
          </div>
        ))}
        {citations.ranges.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-text-muted">Sources</p>
            <CitationGrid
              citations={citations}
              projectId={projectId}
              onCitationClick={onCitationClick}
              citationDials={citationDials}
              showDivider={false}
            />
          </div>
        )}
      </div>
    )
  }

  if (animateEntrance === 'citations') {
    return (
      <div className="space-y-3">
        {content.blocks.map((block, index) => (
          <div key={index}>
            <BlockContent block={block} />
          </div>
        ))}
        {citations.ranges.length > 0 && (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={containerVariants}
            onAnimationComplete={onEntranceComplete}
          >
            <MotionItem>
              <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-text-muted">Sources</p>
            </MotionItem>
            <CitationGrid
              citations={citations}
              projectId={projectId}
              onCitationClick={onCitationClick}
              citationDials={citationDials}
              showDivider={false}
              animateEntrance
            />
          </motion.div>
        )}
      </div>
    )
  }

  return (
    <>
      {content.blocks.map((block, index) => (
        <MotionItem key={index}>
          <BlockContent block={block} />
        </MotionItem>
      ))}
      {citations.ranges.length > 0 && (
        <MotionItem>
          <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-text-muted">Sources</p>
          <CitationGrid
            citations={citations}
            projectId={projectId}
            onCitationClick={onCitationClick}
            citationDials={citationDials}
            showDivider={false}
            animateEntrance
          />
        </MotionItem>
      )}
    </>
  )
}

export function AnswerBlocksRenderer({
  content,
  projectId,
  onCitationClick,
  citationDials,
  animateEntrance = false,
  onEntranceComplete,
}: {
  content: AssistantQaContent
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
  animateEntrance?: AnimateEntranceMode
  onEntranceComplete?: () => void
}) {
  if (typeof content === 'string') {
    const body = <p className="leading-relaxed">{content}</p>
    return (
      <AnimatedShell
        animateEntrance={animateEntrance}
        onEntranceComplete={onEntranceComplete}
      >
        {animateEntrance === 'full' ? <MotionItem>{body}</MotionItem> : body}
      </AnimatedShell>
    )
  }

  if (isAnswerBlock(content)) {
    return (
      <AnimatedShell
        animateEntrance={animateEntrance}
        onEntranceComplete={onEntranceComplete}
        className="space-y-3"
      >
        {animateEntrance === 'full' ? (
          <>
            <MotionItem>
              <p className="leading-relaxed">{content.text}</p>
            </MotionItem>
            <CitationGrid
              citations={content.citations}
              projectId={projectId}
              onCitationClick={onCitationClick}
              citationDials={citationDials}
              animateEntrance
            />
          </>
        ) : (
          <>
            <p className="leading-relaxed">{content.text}</p>
            <CitationGrid
              citations={content.citations}
              projectId={projectId}
              onCitationClick={onCitationClick}
              citationDials={citationDials}
              animateEntrance={animateEntrance === 'citations'}
            />
          </>
        )}
      </AnimatedShell>
    )
  }

  if (isStructuredAnswer(content)) {
    return (
      <AnimatedShell
        animateEntrance={animateEntrance}
        onEntranceComplete={animateEntrance === 'full' ? onEntranceComplete : undefined}
        className={animateEntrance === 'full' ? 'space-y-3' : undefined}
      >
        <StructuredBlocks
          content={content}
          projectId={projectId}
          onCitationClick={onCitationClick}
          citationDials={citationDials}
          animateEntrance={animateEntrance}
          onEntranceComplete={animateEntrance === 'citations' ? onEntranceComplete : undefined}
        />
      </AnimatedShell>
    )
  }

  return null
}
