'use client'

import { useActionState } from 'react'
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
    <div className="mx-auto mt-8 max-w-md px-4 text-text-primary pb-10">
      <div className="mb-6 space-y-1">
        <h1 className="text-xl font-semibold">New Project</h1>
        <p className="text-sm text-text-secondary">Upload media to create a new workspace.</p>
      </div>

      {result && (
        <div
          className="mb-6 rounded-card border border-border-danger bg-surface-danger p-4"
          role="alert"
          aria-live="polite"
        >
          <p className="text-sm text-text-danger">{result.error}</p>
        </div>
      )}

      <form action={formAction} className="space-y-6 rounded-card border border-border bg-surface p-6 shadow-panel">
        <div className="space-y-2">
          <label htmlFor="title" className="block text-sm font-medium text-text-primary">
            Title <span className="text-text-dim">*</span>
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            className="w-full rounded-control border border-border bg-surface-deep px-3 py-2.5 text-sm text-text-primary placeholder:text-text-dim focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent transition-colors"
            placeholder="e.g. Q3 All Hands"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="description" className="block text-sm font-medium text-text-primary">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            className="w-full rounded-control border border-border bg-surface-deep px-3 py-2.5 text-sm text-text-primary placeholder:text-text-dim focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent transition-colors"
            placeholder="Optional context about this media..."
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="media" className="block text-sm font-medium text-text-primary">
            Media file <span className="text-text-dim">*</span>
          </label>
          <div className="rounded-control border border-border bg-surface-deep px-3 py-2.5">
            <input
              id="media"
              name="media"
              type="file"
              required
              accept=".mp3,.mp4,.wav,.ogg,.flac,.m4a,.webm,.mkv,.avi,.mov"
              className="w-full text-sm text-text-secondary file:mr-4 file:rounded-control-sm file:border-0 file:bg-surface-raised file:px-3 file:py-1 file:text-xs file:font-medium file:text-text-primary hover:file:bg-surface-hover hover:file:text-accent transition-colors"
            />
          </div>
          <p className="text-xs text-text-dim">
            Supported formats: MP3, MP4, WAV, M4A, WEBM, MOV. Limit: 500 MB.
          </p>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-control border border-border bg-surface-raised px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-surface-hover hover:border-accent hover:text-accent disabled:opacity-50 transition-colors"
          >
            {isPending ? 'Creating workspace...' : 'Create project'}
          </button>
        </div>
      </form>
    </div>
  )
}
