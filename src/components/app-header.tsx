import Link from 'next/link'

export function AppHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4">
        <div className="flex items-center gap-8">
          <Link href="/projects" className="flex items-center gap-2.5 transition-opacity hover:opacity-80">
            <div className="flex h-5 w-5 items-center justify-center rounded bg-zinc-200">
              <div className="h-2 w-2 rounded-sm bg-black" />
            </div>
            <span className="text-sm font-semibold tracking-wide text-zinc-100">AI-Media Workbench</span>
          </Link>
          
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-500">
            <Link href="/projects" className="transition-colors hover:text-zinc-200">
              Projects
            </Link>
            <Link href="/demo" className="transition-colors hover:text-zinc-200">
              Demo
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <nav className="flex md:hidden items-center gap-4 text-sm font-medium text-zinc-500">
            <Link href="/projects" className="transition-colors hover:text-zinc-200">
              Projects
            </Link>
          </nav>
          
          <Link
            href="/projects/new"
            className="flex items-center justify-center rounded-md border border-white/10 bg-zinc-900/50 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-50"
          >
            + New
          </Link>
        </div>
      </div>
    </header>
  )
}