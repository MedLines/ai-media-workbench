import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { sampleProject } from '@/data/sample-project'
import { ButtonDialsProvider } from '@/app/projects/[projectId]/button-dials'
import { isHostedDemo } from '@/lib/hosted-demo'
import { demoRouteMetadata } from './demo-route-contract'
import { DemoWorkbench } from './demo-workbench'

export const metadata = demoRouteMetadata
export const dynamic = 'force-static'

export default function DemoPage() {
  return (
    <ButtonDialsProvider>
      <div className="flex h-[calc(100dvh-3rem)] flex-col overflow-hidden bg-app-bg text-text-primary font-sans antialiased">
        <header className="flex h-12 shrink-0 select-none items-center justify-between border-b border-border bg-app-bg px-4 sm:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {!isHostedDemo && (
              <>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-accent transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Home</span>
                </Link>
                <div className="h-3 w-[1px] bg-border" />
              </>
            )}

            <span className="text-sm font-semibold text-text-primary max-w-[320px] sm:max-w-[480px] truncate">
              {sampleProject.title}
            </span>
          </div>

          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-dim">
            Demo
          </span>
        </header>

        <main className="flex-1 min-h-0 flex flex-col bg-app-bg">
          <DemoWorkbench />
        </main>
      </div>
    </ButtonDialsProvider>
  )
}
