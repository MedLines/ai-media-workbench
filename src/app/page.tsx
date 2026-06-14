import Image from 'next/image'
import Link from 'next/link'

const features = [
  {
    title: 'Local projects',
    description: 'Upload audio or video. Everything stays on your machine.',
  },
  {
    title: 'Real transcription',
    description: 'Transcribe with local Whisper. Search and seek within your transcripts.',
  },
  {
    title: 'Source-linked moments',
    description: 'Click a transcript row to seek to that moment. Timestamped and traceable.',
  },
] as const

export default function HomePage() {
  return (
    <div className="flex h-full min-h-0 items-center justify-center px-4 sm:px-8 lg:px-12">
      <div className="grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 xl:gap-20">
        <section className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <Image
            src="/logo.webp"
            alt="AI-Media Workbench"
            width={240}
            height={240}
            className="h-[clamp(6.5rem,20vh,11rem)] w-[clamp(6.5rem,20vh,11rem)] object-contain"
            priority
          />
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl xl:text-[2.75rem] xl:leading-tight">
            AI-Media Workbench
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-text-secondary sm:text-base">
            Turn audio/video into searchable transcripts, source-linked answers, and reviewable
            AI-generated knowledge blocks.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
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
          <Link
            href="/demo"
            className="mt-4 inline-flex items-center text-sm font-medium text-text-dim transition-colors hover:text-text-primary"
          >
            View the demo workbench <span className="ml-1">→</span>
          </Link>
        </section>

        <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 lg:gap-2.5">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="rounded-card border border-border bg-surface px-4 py-3 transition-colors hover:bg-surface-hover sm:px-5 sm:py-4"
            >
              <h2 className="text-sm font-semibold text-text-primary">{feature.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-text-secondary sm:text-sm">
                {feature.description}
              </p>
            </article>
          ))}
        </section>
      </div>
    </div>
  )
}
