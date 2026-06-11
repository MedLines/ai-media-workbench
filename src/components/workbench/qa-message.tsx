import type { QaMessage, SourceRange } from '@/lib/workbench/types'
import { flattenAssistantQaText, getAssistantQaCitations } from '@/lib/workbench/flatten-assistant-content'
import { SourceCitationCard } from './source-citation-card'

interface QaMessageProps {
  message: QaMessage
  onSelectRange: (range: SourceRange) => void
}

export function QaMessageRow({ message, onSelectRange }: QaMessageProps) {
  const isUser = message.role === 'user'

  return (
    <article
      className={`flex flex-col gap-2 rounded-lg px-4 py-3 ${
        isUser
          ? 'bg-zinc-100 dark:bg-zinc-800'
          : 'bg-white border border-zinc-200 dark:bg-zinc-900 dark:border-zinc-700'
      }`}
    >
      <span
        className={`text-xs font-medium uppercase tracking-wide ${
          isUser
            ? 'text-zinc-500 dark:text-zinc-400'
            : 'text-zinc-400 dark:text-zinc-500'
        }`}
      >
        {isUser ? 'You' : 'Assistant'}
      </span>

      {isUser ? (
        <p className="text-sm text-zinc-800 dark:text-zinc-200">
          {message.content}
        </p>
      ) : (
        <AssistantContent message={message} onSelectRange={onSelectRange} />
      )}
    </article>
  )
}

function AssistantContent({
  message,
  onSelectRange,
}: {
  message: Extract<QaMessage, { role: 'assistant' }>
  onSelectRange: (range: SourceRange) => void
}) {
  const content = message.content

  if (typeof content === 'string') {
    return (
      <p className="text-sm text-zinc-800 dark:text-zinc-200">{content}</p>
    )
  }

  const text = flattenAssistantQaText(content)
  const citations = getAssistantQaCitations(content)

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-zinc-800 dark:text-zinc-200">{text}</p>
      {citations.ranges.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Sources
          </span>
          <div className="flex flex-col gap-1.5">
            {citations.ranges.map((range) => (
              <SourceCitationCard
                key={`${range.segmentId}-${range.startMs}`}
                range={range}
                onSelectRange={onSelectRange}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}