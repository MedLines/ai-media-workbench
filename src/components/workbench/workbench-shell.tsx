import type { ReactNode } from 'react'

interface WorkbenchShellProps {
  header: ReactNode
  main: ReactNode
  side: ReactNode
}

export function WorkbenchShell({ header, main, side }: WorkbenchShellProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
      <div className="mb-6">{header}</div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">{main}</div>
        <div className="flex flex-col gap-6">{side}</div>
      </div>
    </div>
  )
}