"use client";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import WavesurferPlayer from "@/lib/wave-cn";
import type { WaveformData } from "@/lib/workbench/types";
import type { PlayerDials } from "./player-dials";
import {
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import * as React from "react";

export interface WavePlayerProps {
  src: string;
  title?: string;
  defaultVolume?: number;
  waveColor?: string;
  progressColor?: string;
  barWidth?: number;
  barGap?: number;
  barRadius?: number;
  waveHeight?: number;
  minPxPerSec?: number;
  onPlay?: () => void;
  onPause?: () => void;
  onFinish?: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onWaveSurferReady?: (player: { setTime: (seconds: number) => void; play: () => Promise<void>; pause: () => void }) => void;
  onWaveSurferDestroy?: () => void;
  waveHeader?: React.ReactNode;
  hideTimeDisplay?: boolean;
  hideTransportControls?: boolean;
  className?: string;
  waveformClassName?: string;
  waveClassName?: string;
  waveform?: WaveformData;
  playerDials?: PlayerDials;
}

function formatTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function WavePlayer({
  src,
  title,
  defaultVolume = 0.8,
  waveColor,
  progressColor,
  barWidth,
  barGap,
  barRadius,
  waveHeight,
  minPxPerSec,
  onPlay,
  onPause,
  onFinish,
  onTimeUpdate,
  onWaveSurferReady,
  onWaveSurferDestroy,
  waveHeader,
  hideTimeDisplay = false,
  hideTransportControls = false,
  className,
  waveformClassName,
  waveClassName,
  waveform,
  playerDials,
}: WavePlayerProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const [audioEl, setAudioEl] = React.useState<HTMLAudioElement | null>(null);
  const onReadyRef = React.useRef(onWaveSurferReady);
  const onDestroyRef = React.useRef(onWaveSurferDestroy);
  const onPlayRef = React.useRef(onPlay);
  const onPauseRef = React.useRef(onPause);
  const onFinishRef = React.useRef(onFinish);
  const onTimeUpdateRef = React.useRef(onTimeUpdate);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [volume, setVolume] = React.useState(defaultVolume);
  const [isMuted, setIsMuted] = React.useState(false);
  const [duration, setDuration] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (audio && !audioEl) {
      setAudioEl(audio);
    }
  }, [audioEl]);

  React.useEffect(() => {
    onReadyRef.current = onWaveSurferReady;
    onDestroyRef.current = onWaveSurferDestroy;
    onPlayRef.current = onPlay;
    onPauseRef.current = onPause;
    onFinishRef.current = onFinish;
    onTimeUpdateRef.current = onTimeUpdate;
  });

  React.useEffect(() => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    onReadyRef.current?.({
      setTime: (seconds: number) => {
        audio.currentTime = seconds;
      },
      play: () => audio.play(),
      pause: () => {
        audio.pause();
      },
    });

    return () => {
      onDestroyRef.current?.();
    };
  }, []);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const handleLoadedMetadata = () => {
      setDuration(audio.duration || 0);
    };

    const handlePlayEvent = () => {
      setIsPlaying(true);
      onPlayRef.current?.();
    };

    const handlePauseEvent = () => {
      setIsPlaying(false);
      onPauseRef.current?.();
    };

    const handleEnded = () => {
      setIsPlaying(false);
      onFinishRef.current?.();
    };

    const handleTimeUpdateEvent = () => {
      const nextTime = audio.currentTime || 0;
      const nextDuration = audio.duration || 0;
      setCurrentTime(nextTime);
      setDuration(nextDuration);
      onTimeUpdateRef.current?.(nextTime, nextDuration);
    };

    audio.volume = defaultVolume;
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlayEvent);
    audio.addEventListener("pause", handlePauseEvent);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("timeupdate", handleTimeUpdateEvent);
    audio.addEventListener("seeked", handleTimeUpdateEvent);

    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("play", handlePlayEvent);
      audio.removeEventListener("pause", handlePauseEvent);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("timeupdate", handleTimeUpdateEvent);
      audio.removeEventListener("seeked", handleTimeUpdateEvent);
    };
  }, [defaultVolume]);

  const togglePlay = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
      return;
    }
    audio.pause();
  }, []);

  const restart = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }, []);

  const handleVolume = React.useCallback((v: number | readonly number[]) => {
    const value = Array.isArray(v) ? v[0] : v;
    setVolume(value);
    setIsMuted(value === 0);
    if (audioRef.current) {
      audioRef.current.volume = value;
    }
  }, []);

  const toggleMute = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = !isMuted;
    setIsMuted(next);
    audio.volume = next ? 0 : volume;
  }, [isMuted, volume]);

  const enterFullscreen = React.useCallback(() => {
    rootRef.current?.requestFullscreen().catch(() => {});
  }, []);

  const waveformDials = playerDials?.waveform;
  const spacingDials = playerDials?.spacing;
  const controlDials = playerDials?.controls;
  const buttonSize = controlDials?.buttonSize ?? 28;
  const playButtonSize = controlDials?.playButtonSize ?? buttonSize;
  const iconSize = controlDials?.iconSize ?? 13;
  const playIconSize = controlDials?.playIconSize ?? iconSize;

  return (
    <div
      ref={rootRef}
      className={cn("w-full max-w-2xl", className)}
      style={{ display: "flex", flexDirection: "column", gap: spacingDials?.deckGap }}
    >
      <audio
        ref={audioRef}
        preload="metadata"
        className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0"
      />

      {title && (
        <p className="text-sm font-medium text-foreground truncate">
          {title}
        </p>
      )}

      <div
        className={cn(
          "w-full overflow-hidden",
          waveformClassName,
        )}
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: spacingDials?.panelGap,
          paddingLeft: spacingDials?.panelPaddingX,
          paddingRight: spacingDials?.panelPaddingX,
          paddingTop: spacingDials?.panelPaddingY,
          paddingBottom: spacingDials?.panelPaddingY,
        }}
      >
        {waveHeader}

        <WavesurferPlayer
          url={src}
          media={audioEl ?? undefined}
          height={waveHeight ?? waveformDials?.height ?? 16}
          barWidth={barWidth ?? waveformDials?.barWidth ?? 2}
          barGap={barGap ?? waveformDials?.barGap ?? 1}
          barHeight={waveformDials?.barHeight ?? 1}
          barRadius={barRadius ?? waveformDials?.barRadius ?? 10}
          waveColor={waveColor ?? waveformDials?.waveColor ?? "#303030ff"}
          progressColor={progressColor ?? waveformDials?.progressColor ?? "#ff6a1a"}
          minPxPerSec={minPxPerSec ?? waveformDials?.minPxPerSec ?? 1}
          normalize={waveformDials?.normalize ?? false}
          hideScrollbar={true}
          dragToSeek={true}
          peaks={waveform?.peaks}
          duration={waveform ? waveform.durationMs / 1000 : undefined}
          className={waveClassName}
        />

        {!hideTimeDisplay && (
          <div className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        )}

        {!hideTransportControls && (
          <div className="flex items-center" style={{ gap: spacingDials?.controlsGap }}>
            <div className="flex items-center" style={{ gap: spacingDials?.leftButtonsGap }}>
              <Button
                size="icon"
                variant="secondary"
                style={{ height: playButtonSize, width: playButtonSize }}
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={playIconSize} /> : <Play size={playIconSize} />}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="text-muted-foreground hover:text-foreground"
                style={{ height: buttonSize, width: buttonSize }}
                onClick={restart}
                aria-label="Restart"
              >
                <RotateCcw size={iconSize} />
              </Button>
            </div>

            <div className="ml-auto flex items-center" style={{ gap: spacingDials?.rightControlsGap }}>
              <div
                className="flex items-center"
                style={{ gap: spacingDials?.volumeGap, width: controlDials?.volumeWidth ?? 96 }}
              >
                <Button
                  size="icon"
                  variant="ghost"
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  style={{ height: buttonSize, width: buttonSize }}
                  onClick={toggleMute}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted ? <VolumeX size={iconSize} /> : <Volume2 size={iconSize} />}
                </Button>
                <Slider
                  className="w-full"
                  value={[isMuted ? 0 : volume]}
                  min={0}
                  max={1}
                  step={0.01}
                  onValueChange={handleVolume}
                  aria-label="Volume"
                />
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="shrink-0 text-muted-foreground hover:text-foreground"
                style={{ height: buttonSize, width: buttonSize }}
                onClick={enterFullscreen}
                aria-label="Enter fullscreen"
              >
                <Maximize2 size={iconSize} />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default WavePlayer;
