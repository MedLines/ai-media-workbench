'use client'

export interface FadeShadowDials {
  fadeHeight: number
  edgeOpacity: number
  centerOpacity: number
  topColor: string
  topShadowOpacity: number
  bottomColor: string
  bottomShadowOpacity: number
}

export interface FadeShadowGroups {
  transcript: FadeShadowDials
  qa: FadeShadowDials
  extracts: FadeShadowDials
  chapters: FadeShadowDials
}

export interface FadeShadowStyles {
  maskImage: string
  overlayBackground: string
}

const FADE_SHADOW_VALUES: FadeShadowGroups = {
  transcript: {
    fadeHeight: 15,
    edgeOpacity: 0.2,
    centerOpacity: 1,
    topColor: '#171717',
    topShadowOpacity: 0.53,
    bottomColor: '#171717',
    bottomShadowOpacity: 0.54,
  },
  qa: {
    fadeHeight: 15,
    edgeOpacity: 0.04,
    centerOpacity: 1,
    topColor: '#000000',
    topShadowOpacity: 0,
    bottomColor: '#000000',
    bottomShadowOpacity: 0,
  },
  extracts: {
    fadeHeight: 16,
    edgeOpacity: 0.37,
    centerOpacity: 1,
    topColor: '#000000',
    topShadowOpacity: 0,
    bottomColor: '#000000',
    bottomShadowOpacity: 0,
  },
  chapters: {
    fadeHeight: 13,
    edgeOpacity: 0.14,
    centerOpacity: 1,
    topColor: '#171717',
    topShadowOpacity: 0.28,
    bottomColor: '#171717',
    bottomShadowOpacity: 0,
  },
}

export function useFadeShadowDials(): FadeShadowGroups {
  return FADE_SHADOW_VALUES
}

export function getFadeShadowStyles(dials: FadeShadowDials, opts?: { bottomFadeEnabled?: boolean }): FadeShadowStyles {
  const bottomFadeEnabled = opts?.bottomFadeEnabled !== false
  const fadeHeight = Math.max(0, dials.fadeHeight)
  const edge = maskStop(dials.edgeOpacity)
  const center = maskStop(dials.centerOpacity)
  const topShadow = colorWithOpacity(dials.topColor, dials.topShadowOpacity)
  const bottomShadow = colorWithOpacity(dials.bottomColor, dials.bottomShadowOpacity)

  const maskImage = bottomFadeEnabled
    ? `linear-gradient(to bottom, ${edge} 0%, ${center} ${fadeHeight}px, ${center} calc(100% - ${fadeHeight}px), ${edge} 100%)`
    : `linear-gradient(to bottom, ${edge} 0%, ${center} ${fadeHeight}px, ${center} 100%)`

  const overlayBackground = bottomFadeEnabled
    ? `linear-gradient(to bottom, ${topShadow} 0%, transparent ${fadeHeight}px, transparent calc(100% - ${fadeHeight}px), ${bottomShadow} 100%)`
    : `linear-gradient(to bottom, ${topShadow} 0%, transparent ${fadeHeight}px, transparent 100%)`

  return { maskImage, overlayBackground }
}

function maskStop(opacity: number): string {
  const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255)
    .toString(16)
    .padStart(2, '0')

  return `#000000${alpha}`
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
