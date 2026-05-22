import Link from 'next/link'

export function AppHeader() {
  return (
    <header className="sticky top-0 z-50 h-12 border-b border-border bg-app-bg flex items-center justify-between pl-[32px] pr-[32px]">
      <div className="flex items-center gap-3">
        <Link href="/projects" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-border">
            <div className="h-2 w-2 rounded-sm bg-accent" />
          </div>
          <span className="text-xs font-semibold text-text-primary">AI-Media Workbench</span>
        </Link>

        <div className="h-3 w-[1px] bg-border" />

        <nav className="flex items-center gap-4 text-xs font-medium text-text-muted">
          <Link href="/projects" className="transition-colors hover:text-accent">
            Projects
          </Link>
          <Link href="/demo" className="transition-colors hover:text-accent">
            Demo
          </Link>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/projects/new"
          className="flex items-center justify-center rounded-control border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium text-text-button transition-colors hover:border-accent hover:text-accent"
        >
          + New
        </Link>
      </div>
    </header>
  )
}