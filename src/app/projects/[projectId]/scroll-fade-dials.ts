'use client'

import { DialStore, useDialKit } from 'dialkit'
import type { DialValue } from 'dialkit'
import type { CSSProperties } from 'react'

type BlendMode = NonNullable<CSSProperties['mixBlendMode']>

interface ScrollFadeMaskDials {
  fadeHeight: number
  edgeOpacity: number
  centerOpacity: number
}

interface ScrollFadeOverlayDials {
  height: number
  topColor: string
  topOpacity: number
  bottomColor: string
  bottomOpacity: number
  blendMode: string
}

interface ScrollFadeSectionDials {
  mask: ScrollFadeMaskDials
  overlay: ScrollFadeOverlayDials
}

export interface ScrollFadeDials {
  transcript: ScrollFadeSectionDials
  qa: ScrollFadeSectionDials
}

export interface ScrollFadeStyles {
  maskImage: string
  overlayBackground: string
  overlayMixBlendMode: BlendMode
}

const ORIGINAL_SCROLL_FADE_VALUES = {
  'transcript.mask.fadeHeight': 16,
  'transcript.mask.edgeOpacity': 0,
  'transcript.mask.centerOpacity': 1,
  'transcript.overlay.height': 48,
  'transcript.overlay.topColor': '#000000',
  'transcript.overlay.topOpacity': 0,
  'transcript.overlay.bottomColor': '#000000',
  'transcript.overlay.bottomOpacity': 0,
  'transcript.overlay.blendMode': 'normal',
  'qa.mask.fadeHeight': 24,
  'qa.mask.edgeOpacity': 0,
  'qa.mask.centerOpacity': 1,
  'qa.overlay.height': 11,
  'qa.overlay.topColor': '#000000',
  'qa.overlay.topOpacity': 0,
  'qa.overlay.bottomColor': '#000000',
  'qa.overlay.bottomOpacity': 0,
  'qa.overlay.blendMode': 'screen',
} satisfies Record<string, DialValue>

export function useScrollFadeDials(): ScrollFadeDials {
  return useDialKit('Scroll fades', {
    resetToOriginal: { type: 'action', label: 'Reset to original look' },
    transcript: {
      mask: {
        fadeHeight: [16, 0, 96, 1],
        edgeOpacity: [0, 0, 1, 0.01],
        centerOpacity: [1, 0, 1, 0.01],
      },
      overlay: {
        height: [48, 0, 160, 1],
        topColor: { type: 'color', default: '#000000' },
        topOpacity: [0, 0, 1, 0.01],
        bottomColor: { type: 'color', default: '#000000' },
        bottomOpacity: [0, 0, 1, 0.01],
        blendMode: {
          type: 'select',
          options: [
            'normal',
            'multiply',
            'screen',
            'overlay',
            'darken',
            'lighten',
            'color-dodge',
            'color-burn',
            'hard-light',
            'soft-light',
            'difference',
            'exclusion',
            'hue',
            'saturation',
            'color',
            'luminosity',
          ],
          default: 'normal',
        },
      },
    },
    qa: {
      mask: {
        fadeHeight: [24, 0, 96, 1],
        edgeOpacity: [0, 0, 1, 0.01],
        centerOpacity: [1, 0, 1, 0.01],
      },
      overlay: {
        height: [11, 0, 160, 1],
        topColor: { type: 'color', default: '#000000' },
        topOpacity: [0, 0, 1, 0.01],
        bottomColor: { type: 'color', default: '#000000' },
        bottomOpacity: [0, 0, 1, 0.01],
        blendMode: {
          type: 'select',
          options: [
            'normal',
            'multiply',
            'screen',
            'overlay',
            'darken',
            'lighten',
            'color-dodge',
            'color-burn',
            'hard-light',
            'soft-light',
            'difference',
            'exclusion',
            'hue',
            'saturation',
            'color',
            'luminosity',
          ],
          default: 'screen',
        },
      },
    },
  }, {
    onAction: (action) => {
      if (action !== 'resetToOriginal') return
      resetScrollFadePanels()
    },
  })
}

function resetScrollFadePanels() {
  for (const panel of DialStore.getPanels()) {
    if (panel.name !== 'Scroll fades') continue
    for (const [path, value] of Object.entries(ORIGINAL_SCROLL_FADE_VALUES)) {
      DialStore.updateValue(panel.id, path, value)
    }
  }
}

export function getScrollFadeStyles(dials: ScrollFadeSectionDials): ScrollFadeStyles {
  const maskHeight = Math.max(0, dials.mask.fadeHeight)
  const overlayHeight = Math.max(0, dials.overlay.height)
  const maskEdge = colorWithOpacity('#000000', dials.mask.edgeOpacity)
  const maskCenter = colorWithOpacity('#000000', dials.mask.centerOpacity)
  const overlayTop = colorWithOpacity(dials.overlay.topColor, dials.overlay.topOpacity)
  const overlayBottom = colorWithOpacity(dials.overlay.bottomColor, dials.overlay.bottomOpacity)

  return {
    maskImage: `linear-gradient(to bottom, ${maskEdge} 0%, ${maskCenter} ${maskHeight}px, ${maskCenter} calc(100% - ${maskHeight}px), ${maskEdge} 100%)`,
    overlayBackground: `linear-gradient(to bottom, ${overlayTop} 0%, transparent ${overlayHeight}px, transparent calc(100% - ${overlayHeight}px), ${overlayBottom} 100%)`,
    overlayMixBlendMode: dials.overlay.blendMode as BlendMode,
  }
}

function colorWithOpacity(hexColor: string, opacity: number): string {
  const color = hexColor.length === 4 ? expandShorthandHex(hexColor) : hexColor
  const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255)
    .toString(16)
    .padStart(2, '0')

  return `${color.slice(0, 7)}${alpha}`
}

function expandShorthandHex(hexColor: string): string {
  return `#${hexColor[1]}${hexColor[1]}${hexColor[2]}${hexColor[2]}${hexColor[3]}${hexColor[3]}`
}
