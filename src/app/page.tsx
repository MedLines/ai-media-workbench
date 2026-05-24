import Link from 'next/link'

export default function HomePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-20 space-y-16 text-text-primary">
      <div className="space-y-6 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl text-text-primary">AI-Media Workbench</h1>
        <p className="mx-auto max-w-2xl text-lg leading-relaxed text-text-secondary">
          Turn audio/video into searchable transcripts, source-linked answers, and reviewable
          AI-generated knowledge blocks.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            href="/projects"
            className="inline-flex h-10 items-center justify-center rounded-control bg-text-primary px-6 text-sm font-medium text-app-bg transition-colors hover:bg-text-secondary"
          >
            View projects
          </Link>
          <Link
            href="/projects/new"
            className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-surface-raised px-6 text-sm font-medium text-text-secondary transition-colors hover:border-accent hover:text-accent"
          >
            New project
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="rounded-card border border-border bg-surface p-6 transition-colors hover:bg-surface-hover">
          <h2 className="text-base font-semibold text-text-primary mb-2">Local projects</h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            Upload audio or video. Everything stays on your machine.
          </p>
        </div>
        <div className="rounded-card border border-border bg-surface p-6 transition-colors hover:bg-surface-hover">
          <h2 className="text-base font-semibold text-text-primary mb-2">Real transcription</h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            Transcribe with local Whisper. Search and seek within your transcripts.
          </p>
        </div>
        <div className="rounded-card border border-border bg-surface p-6 transition-colors hover:bg-surface-hover">
          <h2 className="text-base font-semibold text-text-primary mb-2">Source-linked moments</h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            Click a transcript row to seek to that moment. Timestamped and traceable.
          </p>
        </div>
      </div>

      <div className="text-center pt-8 border-t border-border">
        <Link href="/demo" className="inline-flex items-center text-sm font-medium text-text-dim hover:text-text-primary transition-colors">
          View the demo workbench <span className="ml-1">→</span>
        </Link>
      </div>
    </div>
  )
}