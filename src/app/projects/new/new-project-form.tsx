'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { createLocalMediaProjectAction, type CreateLocalMediaProjectActionResult } from '../actions'

const initialState: CreateLocalMediaProjectActionResult | null = null

export function NewProjectForm() {
  const [result, formAction, isPending] = useActionState(
    async (_prev: CreateLocalMediaProjectActionResult | null, formData: FormData) => {
      return createLocalMediaProjectAction(formData)
    },
    initialState,
  )

  return (
    <div className="mx-auto mt-8 max-w-md px-4 text-zinc-50 pb-10">
      <div className="mb-6 space-y-1">
        <h1 className="text-xl font-semibold">New Project</h1>
        <p className="text-sm text-zinc-400">Upload media to create a new workspace.</p>
      </div>

      {result && !result.success && (
        <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/10 p-4">
          <p className="text-sm text-red-400">{result.error}</p>
        </div>
      )}

      {result && result.success && (
        <div className="mb-6 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm space-y-2">
          <p className="font-medium text-emerald-400">Project created successfully.</p>
          <div className="space-y-1 text-emerald-400/80">
            <p className="flex justify-between"><span className="text-emerald-500/60">ID:</span> <code className="font-mono">{result.projectId}</code></p>
            <p className="flex justify-between"><span className="text-emerald-500/60">Path:</span> <code className="font-mono truncate ml-4">{result.mediaPath}</code></p>
          </div>
          <div className="pt-2">
            <Link
              href={`/projects/${result.projectId}`}
              className="inline-block rounded-md border border-emerald-500/30 bg-emerald-500/20 px-4 py-2 text-sm font-medium text-emerald-300 hover:bg-emerald-500/30"
            >
              Open workspace →
            </Link>
          </div>
        </div>
      )}

      <form action={formAction} className="space-y-6 rounded-xl border border-white/10 bg-zinc-900/50 p-6">
        <div className="space-y-2">
          <label htmlFor="title" className="block text-sm font-medium text-zinc-300">
            Title <span className="text-zinc-600">*</span>
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            className="w-full rounded-md border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-50 placeholder-zinc-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
            placeholder="e.g. Q3 All Hands"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="description" className="block text-sm font-medium text-zinc-300">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            className="w-full rounded-md border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-50 placeholder-zinc-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
            placeholder="Optional context about this media..."
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="media" className="block text-sm font-medium text-zinc-300">
            Media file <span className="text-zinc-600">*</span>
          </label>
          <div className="rounded-md border border-white/10 bg-zinc-950 px-3 py-2.5">
            <input
              id="media"
              name="media"
              type="file"
              required
              accept=".mp3,.mp4,.wav,.ogg,.flac,.m4a,.webm,.mkv,.avi,.mov"
              className="w-full text-sm text-zinc-400 file:mr-4 file:rounded file:border-0 file:bg-zinc-800 file:px-3 file:py-1 file:text-xs file:font-medium file:text-zinc-300 hover:file:bg-zinc-700 hover:file:text-zinc-50"
            />
          </div>
          <p className="text-xs text-zinc-500">
            Supported formats: MP3, MP4, WAV, M4A, WEBM, MOV. Limit: 500 MB.
          </p>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-md border border-white/10 bg-zinc-800 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-zinc-700 hover:text-zinc-50 disabled:opacity-50 transition-colors"
          >
            {isPending ? 'Creating workspace...' : 'Create project'}
          </button>
        </div>
      </form>
    </div>
  )
}