'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Trash2, Check, CheckSquare, Square, Search, X } from 'lucide-react'
import { deleteProjectsAction } from './actions'
import { formatTime } from '@/lib/workbench/format-time'

interface Project {
  id: string
  title: string
  description: string | null
  durationMs: number
  hasMedia: boolean
  transcriptCount: number
  chapterCount: number
  jobState: {
    status: string
    progress: number
  }
}

export function ProjectList({ initialProjects }: { initialProjects: Project[] }) {
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [searchQuery, setSearchQuery] = useState('')
  const [isPending, startTransition] = useTransition()

  const filteredProjects = initialProjects.filter((project) => {
    const query = searchQuery.toLowerCase()
    return (
      project.title.toLowerCase().includes(query) ||
      (project.description?.toLowerCase().includes(query) ?? false)
    )
  })

  function toggleSelection(id: string) {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  function toggleAll() {
    if (selectedIds.size === filteredProjects.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredProjects.map((p) => p.id)))
    }
  }

  async function handleDelete() {
    if (selectedIds.size === 0) return
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} projects?`)) return

    startTransition(async () => {
      await deleteProjectsAction(Array.from(selectedIds))
      setIsSelectionMode(false)
      setSelectedIds(new Set())
    })
  }

  return (
    <div className="space-y-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Projects</h1>
          <p className="text-sm text-text-secondary mt-1">Manage your uploaded media and generated outputs.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-dim group-focus-within:text-accent transition-colors" />
            <input
              type="text"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-64 rounded-control border border-border bg-neutral-900 pl-9 pr-10 text-sm text-text-primary placeholder:text-text-dim focus:border-accent focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-dim hover:text-text-primary transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isSelectionMode ? (
              <>
                <button
                  onClick={toggleAll}
                  className="rounded-control border border-border bg-surface-raised px-3 py-2 text-xs font-medium text-text-secondary hover:border-accent hover:text-accent transition-colors flex items-center gap-1.5"
                >
                  {selectedIds.size === filteredProjects.length ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                  {selectedIds.size === filteredProjects.length ? 'Deselect all' : 'Select all'}
                </button>
              <button
                onClick={handleDelete}
                disabled={selectedIds.size === 0 || isPending}
                className="rounded-control border border-border-danger bg-surface-danger-active px-3 py-2 text-xs font-medium text-text-danger hover:bg-surface-danger-hover transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isPending ? 'Deleting...' : `Delete (${selectedIds.size})`}
              </button>
              <button
                onClick={() => {
                  setIsSelectionMode(false)
                  setSelectedIds(new Set())
                }}
                className="rounded-control border border-border bg-surface-raised px-3 py-2 text-xs font-medium text-text-secondary hover:border-accent hover:text-accent transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setIsSelectionMode(true)}
                className="rounded-control border border-zinc-800 bg-neutral-900 px-4 py-2 text-sm font-medium text-text-secondary hover:border-accent hover:text-accent transition-colors flex items-center gap-1.5"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
              <Link
                href="/projects/new"
                className="rounded-control border border bg-neutral-900 px-4 py-2 text-sm font-medium text-text-secondary hover:border-accent hover:text-accent transition-colors"
              >
                New project
              </Link>
            </>
          )}
        </div>
      </div>
    </div>

      {filteredProjects.length === 0 ? (
        <div className="rounded-card border border-dashed border-border bg-surface p-12 text-center">
          <p className="text-sm text-text-dim">
            {searchQuery ? `No projects found matching "${searchQuery}"` : 'No projects yet. Create one to get started.'}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => {
            const isSelected = selectedIds.has(project.id)
            
            const content = (
              <div className="flex items-start justify-between gap-4 mb-2">
                <span className="font-semibold text-text-primary group-hover:text-accent line-clamp-1 transition-colors">{project.title}</span>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 rounded-[8px] bg-zinc-800 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-zinc-300 border border-border">
                    {project.jobState.status === 'completed'
                      ? 'Completed'
                      : project.jobState.status === 'error'
                        ? 'Error'
                        : project.jobState.status === 'idle'
                          ? 'Ready'
                          : `${project.jobState.status} ${project.jobState.progress}%`}
                  </span>
                  {isSelectionMode && (
                    <div className={`shrink-0 flex items-center justify-center w-5 h-5 rounded border transition-colors ${isSelected ? 'bg-accent border-accent' : 'bg-surface-raised border-border'}`}>
                      {isSelected && <Check className="h-3.5 w-3.5 text-white" />}
                    </div>
                  )}
                </div>
              </div>
            )

            return (
              <li key={project.id} className="relative">
                {isSelectionMode ? (
                  <button
                    onClick={() => toggleSelection(project.id)}
                    className={`group block w-full text-left rounded-card border transition-colors p-5 ${isSelected ? 'border-accent bg-surface-hover/50' : 'border-border bg-surface hover:bg-surface-hover'}`}
                  >
                    {content}
                    {project.description ? (
                      <p className="text-sm text-text-secondary line-clamp-2 h-10 mb-4">
                        {project.description}
                      </p>
                    ) : (
                      <div className="h-10 mb-4"></div>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-text-dim">
                      {project.hasMedia && <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-status-success opacity-80"></span>Media</span>}
                      <span>{project.transcriptCount} segments</span>
                      <span>{project.chapterCount} chapters</span>
                      {project.durationMs > 0 && (
                        <span className="ml-auto tabular-nums">{formatTime(project.durationMs)}</span>
                      )}
                    </div>
                  </button>
                ) : (
                  <Link
                    href={`/projects/${project.id}`}
                    className="group block rounded-card border border-zinc-800 bg-neutral-900 p-5 transition-colors hover:bg-surface-hover"
                  >
                    {content}
                    {project.description ? (
                      <p className="text-sm text-text-secondary line-clamp-2 h-10 mb-4">
                        {project.description}
                      </p>
                    ) : (
                      <div className="h-10 mb-4"></div>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-text-dim">
                      {project.hasMedia && <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-status-success opacity-80"></span>Media</span>}
                      <span>{project.transcriptCount} segments</span>
                      <span>{project.chapterCount} chapters</span>
                      {project.durationMs > 0 && (
                        <span className="ml-auto tabular-nums">{formatTime(project.durationMs)}</span>
                      )}
                    </div>
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
