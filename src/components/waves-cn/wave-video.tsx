"use client";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import WavesurferPlayer from "@/lib/wave-cn";
import type { WaveformData } from "@/lib/workbench/types";
import { Maximize2, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type VideoHTMLAttributes,
} from "react";

function formatTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface InstantPlaybackController {
  setTime: (seconds: number) => void;
  play: () => Promise<void>;
  pause: () => void;
}

export type WaveVideoProps = {
  url: string;
  waveColor?: string;
  progressColor?: string;
  waveHeight?: number;
  barWidth?: number;
  barGap?: number;
  barRadius?: number;
  showVideo?: boolean;
  className?: string;
  style?: CSSProperties;
  videoClassName?: string;
  videoStyle?: CSSProperties;
  waveformClassName?: string;
  waveClassName?: string;
  videoProps?: VideoHTMLAttributes<HTMLVideoElement>;
  waveHeader?: ReactNode;
  hideTimeDisplay?: boolean;
  hideTransportControls?: boolean;
  onPlay?: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onWaveSurferReady?: (player: InstantPlaybackController) => void;
  onWaveSurferDestroy?: () => void;
  waveform?: WaveformData;
};

export function WaveVideo({
  url,
  waveColor,
  progressColor,
  waveHeight,
  barWidth,
  barGap,
  barRadius,
  showVideo = true,
  className,
  style,
  videoClassName,
  videoStyle,
  waveformClassName,
  waveClassName,
  videoProps,
  waveHeader,
  hideTimeDisplay = false,
  hideTransportControls = false,
  onPlay,
  onTimeUpdate,
  onWaveSurferReady,
  onWaveSurferDestroy,
  waveform,
}: WaveVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onPlayRef = useRef(onPlay);
  const onTimeUpdateRef = useRef(onTimeUpdate);

  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);

  useEffect(() => {
    onPlayRef.current = onPlay;
    onTimeUpdateRef.current = onTimeUpdate;
  });

  useEffect(() => {
    const video = videoRef.current;
    setVideoEl(video);

    if (!video) return;

    onWaveSurferReady?.({
      setTime: (seconds: number) => {
        video.currentTime = seconds;
      },
      play: () => video.play(),
      pause: () => {
        video.pause();
      },
    });

    return () => {
      onWaveSurferDestroy?.();
    };
  }, [onWaveSurferDestroy, onWaveSurferReady]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setDuration(video.duration || 0);
    };

    const handlePlayEvent = () => {
      setIsPlaying(true);
      onPlayRef.current?.();
    };
    const handlePauseEvent = () => setIsPlaying(false);
    const handleEnded = () => setIsPlaying(false);
    const handleTimeUpdateEvent = () => {
      const nextTime = video.currentTime || 0;
      const nextDuration = video.duration || duration;
      setCurrentTime(nextTime);
      setDuration(nextDuration);
      onTimeUpdateRef.current?.(nextTime, nextDuration);
    };

    video.volume = volume;
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("play", handlePlayEvent);
    video.addEventListener("pause", handlePauseEvent);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("timeupdate", handleTimeUpdateEvent);
    video.addEventListener("seeked", handleTimeUpdateEvent);

    if (Number.isFinite(video.duration) && video.duration > 0) {
      handleLoadedMetadata();
    }

    return () => {
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("play", handlePlayEvent);
      video.removeEventListener("pause", handlePauseEvent);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("timeupdate", handleTimeUpdateEvent);
      video.removeEventListener("seeked", handleTimeUpdateEvent);
    };
  }, [duration, volume]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
      return;
    }
    video.pause();
  };

  const restart = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.play().catch(() => {});
  };

  const handleVolume = (v: number | readonly number[]) => {
    const value = Array.isArray(v) ? v[0] : v;
    setVolume(value);
    setIsMuted(value === 0);
    if (videoRef.current) videoRef.current.volume = value;
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const next = !isMuted;
    setIsMuted(next);
    video.volume = next ? 0 : volume;
  };

  const enterFullscreen = () => {
    videoRef.current?.requestFullscreen().catch(() => {});
  };

  return (
    <div className={cn("w-full space-y-3", className)} style={style}>
      <video
        ref={videoRef}
        src={url}
        controls={false}
        playsInline
        className={cn(
          showVideo
            ? cn("w-full bg-black object-cover", videoClassName)
            : "pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0",
        )}
        style={videoStyle}
        {...videoProps}
        onClick={(event) => {
          if (showVideo) {
            togglePlay();
          }
          videoProps?.onClick?.(event);
        }}
        onLoadedMetadata={(event) => {
          setDuration(event.currentTarget.duration || 0);
          videoProps?.onLoadedMetadata?.(event);
        }}
      />

      <div
        className={cn(
          "w-full space-y-3 overflow-hidden px-0",
          waveformClassName,
        )}
      >
        {waveHeader}

        <WavesurferPlayer
          url={showVideo ? undefined : url}
          media={videoEl ?? undefined}
          height={waveHeight ?? 56}
          barWidth={barWidth ?? 2}
          barGap={barGap ?? 1}
          barRadius={barRadius ?? 10}
          waveColor={waveColor ?? "#303030ff"}
          progressColor={progressColor ?? "#ff6a1a"}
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
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Button
                size="icon"
                variant="secondary"
                className="h-9 w-9"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={17} /> : <Play size={17} />}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={restart}
                aria-label="Restart"
              >
                <RotateCcw size={15} />
              </Button>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <div className="flex w-36 items-center gap-2">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={toggleMute}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </Button>
                <Slider
                  value={[isMuted ? 0 : volume]}
                  min={0}
                  max={1}
                  step={0.01}
                  onValueChange={handleVolume}
                  aria-label="Volume"
                />
              </div>
              {showVideo && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={enterFullscreen}
                  aria-label="Enter fullscreen"
                >
                  <Maximize2 className="size-4" />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default WaveVideo;
