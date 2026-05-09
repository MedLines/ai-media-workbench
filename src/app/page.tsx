import Link from 'next/link'

export default function HomePage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-16 space-y-10">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">AI-Media Workbench</h1>
        <p className="text-lg text-gray-600">
          Turn audio/video into searchable transcripts, source-linked answers, and reviewable
          AI-generated knowledge blocks.
        </p>
        <div className="flex gap-3 pt-2">
          <Link
            href="/projects"
            className="inline-flex items-center justify-center rounded px-4 py-2 text-sm font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            View projects
          </Link>
          <Link
            href="/projects/new"
            className="inline-flex items-center justify-center rounded border px-4 py-2 text-sm font-medium hover:bg-gray-50"
          >
            New project
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border rounded p-4 space-y-1">
          <h2 className="text-sm font-medium">Local projects</h2>
          <p className="text-xs text-gray-500">
            Upload audio or video. Everything stays on your machine.
          </p>
        </div>
        <div className="border rounded p-4 space-y-1">
          <h2 className="text-sm font-medium">Real transcription</h2>
          <p className="text-xs text-gray-500">
            Transcribe with local Whisper. Search and seek within your transcripts.
          </p>
        </div>
        <div className="border rounded p-4 space-y-1">
          <h2 className="text-sm font-medium">Source-linked moments</h2>
          <p className="text-xs text-gray-500">
            Click a transcript row to seek to that moment. Timestamped and traceable.
          </p>
        </div>
      </div>

      <Link href="/demo" className="text-sm text-gray-500 hover:text-gray-700 hover:underline">
        View the demo workbench
      </Link>
    </div>
  )
}