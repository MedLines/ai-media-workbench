'use client'

import { createContext, useContext } from 'react'

/**
 * Whether "Clip" download links can be shown. Clips are cut on the server with ffmpeg, so the hosted
 * demo, which has no server media pipeline, turns them off and keeps the play buttons.
 */
const ClipExportContext = createContext(true)

export const ClipExportProvider = ClipExportContext.Provider

export function useCanExportClips(): boolean {
  return useContext(ClipExportContext)
}
