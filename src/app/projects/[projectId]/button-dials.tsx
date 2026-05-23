'use client'

import { createContext, useContext } from 'react'

interface ButtonGroupDials {
  height: number
  borderColor: string
  borderWidth: string
  bgColor: string
  textColor: string
  fontSize: number
  borderRadius: string
  hoverBorderColor: string
  hoverBgColor: string
  hoverTextColor: string
}

interface CitationDials {
  bgColor: string
  borderColor: string
  borderWidth: string
  textColor: string
  fontSize: number
  borderRadius: string
  hoverBorderColor: string
  hoverBgColor: string
  hoverTextColor: string
}

export interface ButtonDials {
  clearQa: ButtonGroupDials
  generateChapters: ButtonGroupDials
  generateExtracts: ButtonGroupDials
  exportBtn: ButtonGroupDials
  deleteProject: ButtonGroupDials
  citation: CitationDials
}

const ButtonDialsContext = createContext<ButtonDials | null>(null)

const DEFAULT_BUTTON_DIALS: ButtonDials = {
  clearQa: {
    height: 35,
    borderColor: '#2a2a2a',
    borderWidth: '0.61',
    bgColor: '#171717',
    textColor: '#f53838',
    fontSize: 10,
    borderRadius: '6',
    hoverBorderColor: '#2a2a2a',
    hoverBgColor: '#202020',
    hoverTextColor: '#f53838',
  },
  generateChapters: {
    height: 28,
    borderColor: '#2a2a2a',
    borderWidth: '0.61',
    bgColor: '#171717',
    textColor: '#e5e5e5',
    fontSize: 10,
    borderRadius: '6',
    hoverBorderColor: '#383838',
    hoverBgColor: '#2a2a2a',
    hoverTextColor: '#e5e5e5',
  },
  generateExtracts: {
    height: 35,
    borderColor: '#2a2a2a',
    borderWidth: '0.61',
    bgColor: '#171717',
    textColor: '#e5e5e5',
    fontSize: 10,
    borderRadius: '6',
    hoverBorderColor: '#383838',
    hoverBgColor: '#202020',
    hoverTextColor: '#ffffff',
  },
  exportBtn: {
    height: 28,
    borderColor: '#2a2a2a',
    borderWidth: '0.61',
    bgColor: '#171717',
    textColor: '#e5e5e5',
    fontSize: 12,
    borderRadius: '6',
    hoverBorderColor: '#383838',
    hoverBgColor: '#202020',
    hoverTextColor: '#ffffff',
  },
  deleteProject: {
    height: 28,
    borderColor: '#4a1212',
    borderWidth: '0.61',
    bgColor: '#2c0707',
    textColor: '#f8d3d3',
    fontSize: 14,
    borderRadius: '8',
    hoverBorderColor: '#991b1b',
    hoverBgColor: '#4b1515',
    hoverTextColor: '#f8d3d3',
  },
  citation: {
    bgColor: '#171717',
    borderColor: '#303030',
    borderWidth: '1',
    textColor: '#a1a1aa',
    fontSize: 10,
    borderRadius: '4',
    hoverBorderColor: '#404040',
    hoverBgColor: '#27272a',
    hoverTextColor: '#ffffff',
  },
}

export function useButtonDials(): ButtonDials {
  const dials = useContext(ButtonDialsContext)
  if (!dials) throw new Error('useButtonDials must be used inside <ButtonDialsProvider>')
  return dials
}

export function ButtonDialsProvider({ children }: { children: React.ReactNode }) {
  return (
    <ButtonDialsContext.Provider value={DEFAULT_BUTTON_DIALS}>
      {children}
    </ButtonDialsContext.Provider>
  )
}
