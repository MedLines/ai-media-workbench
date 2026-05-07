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
    <div className="max-w-md mx-auto mt-12 space-y-6">
      <h1 className="text-xl font-semibold">New Project</h1>

      {result && !result.success && (
        <p className="text-red-600 text-sm">{result.error}</p>
      )}

      {result && result.success && (
        <div className="bg-green-50 border border-green-200 rounded p-3 text-sm space-y-1">
          <p className="font-medium text-green-800">Project created</p>
          <p>ID: <code className="text-green-700">{result.projectId}</code></p>
          <p>Path: <code className="text-green-700">{result.mediaPath}</code></p>
          <Link
            href={`/projects/${result.projectId}`}
            className="inline-block mt-2 text-blue-600 hover:underline"
          >
            View project
          </Link>
        </div>
      )}

      <form action={formAction} className="space-y-4">
        <div>
          <label htmlFor="title" className="block text-sm font-medium mb-1">
            Title *
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            className="w-full border rounded px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium mb-1">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            className="w-full border rounded px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="media" className="block text-sm font-medium mb-1">
            Media file *
          </label>
          <input
            id="media"
            name="media"
            type="file"
            required
            accept=".mp3,.mp4,.wav,.ogg,.flac,.m4a,.webm,.mkv,.avi,.mov"
            className="w-full text-sm"
          />
          <p className="text-xs text-gray-500 mt-1">
            Local test upload limit: 200 MB
          </p>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full bg-blue-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {isPending ? 'Creating...' : 'Create project'}
        </button>
      </form>
    </div>
  )
}