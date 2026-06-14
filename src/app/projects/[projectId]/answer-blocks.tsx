'use client'

import type { AssistantQaContent, SourceCitation } from '@/lib/workbench/types'
import { getAssistantQaCitations } from '@/lib/workbench/flatten-assistant-content'
import { formatTime } from '@/lib/workbench/format-time'
import { Play, Scissors } from 'lucide-react'
import type { ButtonDials } from './button-dials'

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

function CitationGrid({
  citations,
  projectId,
  onCitationClick,
  citationDials,
  showDivider = true,
}: {
  citations: SourceCitation
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
  showDivider?: boolean
}) {
  if (citations.ranges.length === 0) return null

  return (
    <div
      className={
        showDivider
          ? 'mt-1 grid grid-cols-1 gap-2 border-t border-border-subtle pt-2.5 @sm/sidebar:grid-cols-2'
          : 'grid grid-cols-1 gap-2 @sm/sidebar:grid-cols-2'
      }
    >
      {citations.ranges.map((range, i) => (
        <div key={`${range.segmentId}-${i}`} className="flex gap-1.5">
          <button
            type="button"
            onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
            className="flex-1 flex items-center justify-center gap-1 px-2 py-1 font-semibold transition"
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
          <a
            href={clipHref(projectId, range.startMs, range.endMs)}
            download
            className="flex-1 flex items-center justify-center gap-1 px-2 py-1 font-semibold transition"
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
        </div>
      ))}
    </div>
  )
}

export function AnswerBlocksRenderer({
  content,
  projectId,
  onCitationClick,
  citationDials,
}: {
  content: AssistantQaContent
  projectId: string
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  citationDials: ButtonDials['citation']
}) {
  if (typeof content === 'string') {
    return (
      <>
        <p className="leading-relaxed">{content}</p>
      </>
    )
  }

  if (isAnswerBlock(content)) {
    return (
      <>
        <p className="leading-relaxed">{content.text}</p>
        <CitationGrid
          citations={content.citations}
          projectId={projectId}
          onCitationClick={onCitationClick}
          citationDials={citationDials}
        />
      </>
    )
  }

  if (isStructuredAnswer(content)) {
    const citations = getAssistantQaCitations(content)
    return (
      <div className="space-y-3">
        {content.blocks.map((block, index) => (
          <div key={index}>
            {block.kind === 'paragraph' && (
              <p className="leading-relaxed">{block.text}</p>
            )}
            {block.kind === 'quote' && (
              <blockquote className="border-l-2 border-accent pl-2.5 italic text-text-secondary">
                <p>{block.text}</p>
                {block.attribution && (
                  <footer className="mt-1 text-[10px] not-italic text-text-muted">— {block.attribution}</footer>
                )}
              </blockquote>
            )}
            {block.kind === 'list' && (
              <ul className="list-disc space-y-1 pl-4">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            )}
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

  return null
}
