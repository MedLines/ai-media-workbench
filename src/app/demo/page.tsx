import { sampleProject } from '@/data/sample-project'
import { formatTime } from '@/lib/workbench/format-time'

export default function DemoPage() {
  const project = sampleProject

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
        {project.title}
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        {project.description}
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-500">
        Duration: {formatTime(project.durationMs)}
      </p>

      <div className="mt-8">
        <h2 className="text-lg font-medium text-zinc-800 dark:text-zinc-200">
          Transcript
        </h2>
        <ul className="mt-4 space-y-3">
          {project.transcript.slice(0, 5).map((seg) => (
            <li key={seg.id} className="flex gap-3">
              <span className="shrink-0 text-sm tabular-nums text-zinc-400 dark:text-zinc-500">
                {formatTime(seg.startMs)}
              </span>
              {seg.speaker && (
                <span className="shrink-0 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  {seg.speaker}
                </span>
              )}
              <span className="text-sm text-zinc-800 dark:text-zinc-200">
                {seg.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}