'use client'

export interface PlayerDials {
  waveform: {
    height: number
    barWidth: number
    barGap: number
    barHeight: number
    barRadius: number
    minPxPerSec: number
    normalize: boolean
    waveColor: string
    progressColor: string
  }
  spacing: {
    deckPadding: number
    deckGap: number
    panelPaddingX: number
    panelPaddingY: number
    panelGap: number
    controlsGap: number
    leftButtonsGap: number
    rightControlsGap: number
    volumeGap: number
  }
  controls: {
    buttonSize: number
    playButtonSize: number
    iconSize: number
    playIconSize: number
    volumeWidth: number
  }
}

const PLAYER_DIAL_VALUES: PlayerDials = {
  waveform: {
    height: 32,
    barWidth: 1,
    barGap: 1,
    barHeight: 0.7,
    barRadius: 10,
    minPxPerSec: 1,
    normalize: true,
    waveColor: '#404040',
    progressColor: '#fd682e',
  },
  spacing: {
    deckPadding: 8,
    deckGap: 8,
    panelPaddingX: 8,
    panelPaddingY: 8,
    panelGap: 6,
    controlsGap: 4,
    leftButtonsGap: 8,
    rightControlsGap: 8,
    volumeGap: 8,
  },
  controls: {
    buttonSize: 28,
    playButtonSize: 28,
    iconSize: 10,
    playIconSize: 16,
    volumeWidth: 109,
  },
}

export function usePlayerDials(): PlayerDials {
  return PLAYER_DIAL_VALUES
}
