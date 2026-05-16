import Link from 'next/link'

export default function HomePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-20 space-y-16 text-zinc-50">
      <div className="space-y-6 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl text-zinc-50">AI-Media Workbench</h1>
        <p className="mx-auto max-w-2xl text-lg leading-relaxed text-zinc-400">
          Turn audio/video into searchable transcripts, source-linked answers, and reviewable
          AI-generated knowledge blocks.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            href="/projects"
            className="inline-flex h-10 items-center justify-center rounded-md bg-zinc-100 px-6 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
          >
            View projects
          </Link>
          <Link
            href="/projects/new"
            className="inline-flex h-10 items-center justify-center rounded-md border border-white/10 bg-zinc-900/50 px-6 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-50"
          >
            New project
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-6 transition-colors hover:bg-zinc-800/50">
          <h2 className="text-base font-semibold text-zinc-100 mb-2">Local projects</h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Upload audio or video. Everything stays on your machine.
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-6 transition-colors hover:bg-zinc-800/50">
          <h2 className="text-base font-semibold text-zinc-100 mb-2">Real transcription</h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Transcribe with local Whisper. Search and seek within your transcripts.
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-6 transition-colors hover:bg-zinc-800/50">
          <h2 className="text-base font-semibold text-zinc-100 mb-2">Source-linked moments</h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Click a transcript row to seek to that moment. Timestamped and traceable.
          </p>
        </div>
      </div>

      <div className="text-center pt-8 border-t border-white/5">
        <Link href="/demo" className="inline-flex items-center text-sm font-medium text-zinc-500 hover:text-zinc-300 transition-colors">
          View the demo workbench <span className="ml-1">→</span>
        </Link>
      </div>
    </div>
  )
}