'use client';

import { useEffect, useRef } from 'react';

interface MediaPlayerProps {
  audioUrl?: string;
  videoUrl?: string;
  seekToMs?: number;
  seekCount?: number;
}

export function MediaPlayer({ audioUrl, videoUrl, seekToMs, seekCount }: MediaPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (seekToMs === undefined) return;

    const media = videoUrl ? videoRef.current : audioRef.current;
    if (!media) return;

    const targetTime = seekToMs / 1000;

    const seek = () => {
      media.currentTime = targetTime;
    };

    if (media.readyState >= 1) {
      seek();
      return;
    }

    media.addEventListener('loadedmetadata', seek, { once: true });

    return () => {
      media.removeEventListener('loadedmetadata', seek);
    };
  }, [seekToMs, seekCount, videoUrl]);

  if (videoUrl) {
    return (
      <div className="w-full">
        <video
          ref={videoRef}
          className="w-full rounded"
          controls
          src={videoUrl}
        />
      </div>
    );
  }

  if (audioUrl) {
    return (
      <div className="w-full">
        <audio ref={audioRef} className="w-full" controls src={audioUrl} />
      </div>
    );
  }

  return (
    <div className="rounded border border-dashed p-4 text-sm text-zinc-500">
      No media file available in this demo yet.
    </div>
  );
}