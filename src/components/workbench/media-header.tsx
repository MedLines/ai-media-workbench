import { formatTime } from '@/lib/workbench/format-time';
import type { MediaProject } from '@/lib/workbench/types';

interface MediaHeaderProps {
  project: MediaProject;
}

function formatJobStatus(status: MediaProject['jobState']['status']) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function MediaHeader({ project }: MediaHeaderProps) {
  return (
    <header>
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
        {project.title}
      </h1>

      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        {project.description}
      </p>

      <div className="mt-2 flex gap-4 text-sm text-zinc-500 dark:text-zinc-400">
        <span>{formatTime(project.durationMs)}</span>
        <span>{project.transcript.length} segments</span>
        <span>{formatJobStatus(project.jobState.status)}</span>
      </div>
    </header>
  );
}