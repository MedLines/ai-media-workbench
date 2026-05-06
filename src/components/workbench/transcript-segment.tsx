import type { TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'

interface TranscriptSegmentRowProps {
  segment: TranscriptSegment
  isSelected: boolean
  isMatch?: boolean
  onSelect: (segmentId: string) => void
}

export function TranscriptSegmentRow({
  segment,
  isSelected,
  isMatch = true,
  onSelect,
}: TranscriptSegmentRowProps) {
  return (
    <li
      className={`flex gap-3 rounded px-2 py-1 cursor-pointer transition-colors ${
        isSelected
          ? 'bg-zinc-100 dark:bg-zinc-800'
          : isMatch
            ? 'hover:bg-zinc-50 dark:hover:bg-zinc-900'
            : 'opacity-40 hover:bg-zinc-50 dark:hover:bg-zinc-900'
      }`}
      onClick={() => onSelect(segment.id)}
    >
      <span className="shrink-0 text-sm tabular-nums text-zinc-400 dark:text-zinc-500">
        {formatTime(segment.startMs)}
      </span>
      {segment.speaker && (
        <span className="shrink-0 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {segment.speaker}
        </span>
      )}
      <span dir="auto" className="text-sm text-zinc-800 dark:text-zinc-200">
        {segment.text}
      </span>
    </li>
  )
}