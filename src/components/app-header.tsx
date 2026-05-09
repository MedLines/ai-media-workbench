import Link from 'next/link'

export function AppHeader() {
  return (
    <header className="border-b">
      <div className="max-w-6xl mx-auto px-4 h-12 flex items-center justify-between">
        <Link href="/projects" className="font-semibold text-sm">
          AI-Media Workbench
        </Link>
        <nav className="flex gap-4 text-sm">
          <Link href="/projects" className="text-gray-600 hover:text-gray-900">
            Projects
          </Link>
          <Link href="/projects/new" className="text-gray-600 hover:text-gray-900">
            New project
          </Link>
          <Link href="/demo" className="text-gray-600 hover:text-gray-900">
            Demo
          </Link>
        </nav>
      </div>
    </header>
  )
}