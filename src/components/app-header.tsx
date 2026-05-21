import Link from 'next/link'

export function AppHeader() {
  return (
    <header className="sticky top-0 z-50 h-12 border-b border-[#222222] bg-[#0A0A0A] flex items-center justify-between pl-[32px] pr-[32px]">
      <div className="flex items-center gap-3">
        <Link href="/projects" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-[#222222]">
            <div className="h-2 w-2 rounded-sm bg-[#ff6a1a]" />
          </div>
          <span className="text-xs font-semibold text-[#f5f5f5]">AI-Media Workbench</span>
        </Link>

        <div className="h-3 w-[1px] bg-[#222222]" />

        <nav className="flex items-center gap-4 text-xs font-medium text-[#888888]">
          <Link href="/projects" className="transition-colors hover:text-[#ff6a1a]">
            Projects
          </Link>
          <Link href="/demo" className="transition-colors hover:text-[#ff6a1a]">
            Demo
          </Link>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/projects/new"
          className="flex items-center justify-center rounded-[60px] border border-[#222222] bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#c5c5c5] transition-colors hover:border-[#ff6a1a] hover:text-[#ff6a1a]"
        >
          + New
        </Link>
      </div>
    </header>
  )
}