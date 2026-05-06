import type { SourceRange } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'

interface SourceCitationCardProps {
  range: SourceRange
  onSelectRange: (range: SourceRange) => void
}

export function SourceCitationCard({
  range,
  onSelectRange,
}: SourceCitationCardProps) {
  return (
    <button
      type="button"
      className="flex flex-col gap-1 rounded border border-zinc-200 bg-zinc-50 px-3 py-2 text-left transition-colors hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500"
      onClick={() => onSelectRange(range)}
    >
      <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
        {formatTime(range.startMs)} – {formatTime(range.endMs)}
      </span>
      {range.text && (
        <span dir="auto" className="text-sm text-zinc-700 dark:text-zinc-300">
          {range.text}
        </span>
      )}
    </button>
  )
}