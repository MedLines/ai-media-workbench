import Image from 'next/image'
import Link from 'next/link'
import { ProviderConfigGlobalBar } from '@/components/provider-config-global-bar'

export function AppHeader() {
  return (
    <header className="sticky top-0 z-50 flex h-12 items-center justify-between gap-4 border-b border-border bg-app-bg pl-[32px] pr-[32px]">
      <div className="flex shrink-0 items-center gap-3">
        <Link href="/projects" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <Image
            src="/logo.webp"
            alt="AI-Media Workbench"
            width={20}
            height={20}
            className="h-5 w-5 object-contain"
            priority
          />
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

      <div className="flex shrink-0 items-center gap-2">
        <ProviderConfigGlobalBar />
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
