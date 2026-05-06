import type { ExtractedItem, SourceRange } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { SourceCitationCard } from './source-citation-card'

type ReviewStatus = 'pending' | 'useful' | 'hidden'

interface ReviewItemCardProps {
  item: ExtractedItem
  status: ReviewStatus
  onStatusChange: (status: ReviewStatus) => void
  onSelectRange: (range: SourceRange) => void
}

const typeLabel: Record<ExtractedItem['type'], string> = {
  quote: 'Quote',
  chapter: 'Chapter',
  insight: 'Insight',
}

const statusStyles: Record<ReviewStatus, string> = {
  pending:
    'border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900',
  useful:
    'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950',
  hidden:
    'border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 opacity-40',
}

const statusButtonStyles: Record<ReviewStatus, string> = {
  pending: 'text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200',
  useful: 'text-blue-600 dark:text-blue-400',
  hidden: 'text-zinc-400 dark:text-zinc-500 line-through',
}

export function ReviewItemCard({
  item,
  status,
  onStatusChange,
  onSelectRange,
}: ReviewItemCardProps) {
  return (
    <article
      className={`rounded-lg border px-4 py-3 ${statusStyles[status]}`}
    >
      <div className="flex items-center gap-2">
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
          {typeLabel[item.type]}
        </span>
        <span className="text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
          {formatTime(item.timestamp)}
        </span>
      </div>
      <h4 className="mt-1.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {item.title}
      </h4>
      <p dir="auto" className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        {item.content}
      </p>
      {item.citations.ranges.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          {item.citations.ranges.map((range) => (
            <SourceCitationCard
              key={`${range.segmentId}-${range.startMs}`}
              range={range}
              onSelectRange={onSelectRange}
            />
          ))}
        </div>
      )}
      <div className="mt-3 flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => onStatusChange('useful')}
          className={`px-2 py-0.5 text-xs font-medium ${status === 'useful' ? 'underline' : ''} ${statusButtonStyles.useful}`}
          aria-label="Mark useful"
        >
          Useful
        </button>
        <button
          type="button"
          onClick={() => onStatusChange('hidden')}
          className={`px-2 py-0.5 text-xs font-medium ${status === 'hidden' ? 'underline' : ''} ${statusButtonStyles.hidden}`}
          aria-label="Hide"
        >
          Hide
        </button>
        {status !== 'pending' && (
          <button
            type="button"
            onClick={() => onStatusChange('pending')}
            className="px-2 py-0.5 text-xs font-medium text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
            aria-label="Reset"
          >
            Reset
          </button>
        )}
      </div>
    </article>
  )
}