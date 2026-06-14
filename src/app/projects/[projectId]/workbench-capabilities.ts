import type { RuntimeMode } from '@/lib/workbench/types'

export function getWorkbenchCapabilities({
  runtimeMode,
  readOnly,
}: {
  runtimeMode: RuntimeMode
  readOnly: boolean
}) {
  const isDemoMode = runtimeMode === 'demo'
  return {
    canAskQuestions: !readOnly || isDemoMode,
    canMutateProject: !readOnly,
  }
}
