"use client";

/* eslint-disable react/display-name, react-hooks/refs, react-hooks/set-state-in-effect */

import {
  useState,
  useEffect,
  useRef,
  memo,
  type ReactElement,
  type RefObject,
} from "react";
import WaveSurfer, {
  type WaveSurferEvents,
  type WaveSurferOptions,
} from "wavesurfer.js";

type WavesurferEventHandler<T extends unknown[]> = (
  wavesurfer: WaveSurfer,
  ...args: T
) => void;

type OnWavesurferEvents = {
  [K in keyof WaveSurferEvents as `on${Capitalize<K>}`]?: WavesurferEventHandler<
    WaveSurferEvents[K]
  >;
};

type PartialWavesurferOptions = Omit<WaveSurferOptions, "container">;

export type WavesurferProps = PartialWavesurferOptions &
  OnWavesurferEvents & {
    className?: string;
  };

export const WAVESURFER_DEFAULTS = {
  waveColor: "var(--muted-foreground)",
  progressColor: "var(--primary)",
  height: 64,
  barWidth: 3,
  barGap: 2,
  barRadius: 2,
  minPxPerSec: 1,
  cursorWidth: 0,
  hideScrollbar: true,
} as const satisfies Partial<WaveSurferOptions>;

const EVENT_PROP_RE = /^on([A-Z])/;
const isEventProp = (key: string) => EVENT_PROP_RE.test(key);
const getEventName = (key: string) =>
  key.replace(EVENT_PROP_RE, (_, $1) =>
    $1.toLowerCase(),
  ) as keyof WaveSurferEvents;

function copyCanvasElement(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement("canvas");
  copy.width = source.width;
  copy.height = source.height;
  copy.className = source.className;
  copy.style.cssText = source.style.cssText;
  copy.getContext("2d")?.drawImage(source, 0, 0);
  return copy;
}

function copyWaveCanvases(source: HTMLElement): HTMLElement {
  const copy = source.cloneNode(false) as HTMLElement;
  copy.style.cssText = source.style.cssText;

  for (const child of Array.from(source.childNodes)) {
    if (child instanceof HTMLCanvasElement) {
      copy.appendChild(copyCanvasElement(child));
    } else if (child instanceof HTMLElement) {
      copy.appendChild(copyWaveCanvases(child));
    } else {
      copy.appendChild(child.cloneNode(true));
    }
  }

  return copy;
}

// ─── Component ───────────────────────────────────────────────────────────────
const WavesurferPlayer = memo(
  (props: WavesurferProps): ReactElement => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const wsRef = useRef<WaveSurfer | null>(null);
    const hoverOverlayRef = useRef<HTMLDivElement | null>(null);
    const { className, ...rest } = props;

    // ── Separate options from event handlers
    const options: Partial<WaveSurferOptions> = {};
    const eventProps: OnWavesurferEvents = {};
    for (const key in rest) {
      if (isEventProp(key))
        eventProps[key as keyof OnWavesurferEvents] = rest[
          key as keyof typeof rest
        ] as never;
      else
        options[key as keyof PartialWavesurferOptions] = rest[
          key as keyof typeof rest
        ] as never;
    }

    // ── Resolve CSS vars
    const waveColor =
      (options.waveColor as string | undefined) ??
      WAVESURFER_DEFAULTS.waveColor;
    const progressColor =
      (options.progressColor as string | undefined) ??
      WAVESURFER_DEFAULTS.progressColor;
    const resolvedWaveColor = useCssVar(waveColor);
    const resolvedProgressColor = useCssVar(progressColor);

    // ── Keep event handlers in a ref — changes never cause re-subscription
    const eventsRef = useRef(eventProps);
    eventsRef.current = eventProps;

    // ── Keep non-url options in a ref — changes applied imperatively
    const optionsRef = useRef(options);
    optionsRef.current = options;

    // ── Create instance only when url or structural options change
    const url = options.url as string | undefined;
    const height =
      (options.height as number | undefined) ?? WAVESURFER_DEFAULTS.height;
    const barWidth =
      (options.barWidth as number | undefined) ?? WAVESURFER_DEFAULTS.barWidth;
    const barGap =
      (options.barGap as number | undefined) ?? WAVESURFER_DEFAULTS.barGap;
    const barHeight = options.barHeight as number | undefined;
    const barRadius =
      (options.barRadius as number | undefined) ??
      WAVESURFER_DEFAULTS.barRadius;
    const minPxPerSec =
      (options.minPxPerSec as number | undefined) ??
      WAVESURFER_DEFAULTS.minPxPerSec;
    const cursorWidth =
      (options.cursorWidth as number | undefined) ??
      WAVESURFER_DEFAULTS.cursorWidth;
    const dragToSeek = options.dragToSeek as boolean | undefined;
    const media = options.media as HTMLMediaElement | undefined;
    const peaks = options.peaks as WaveSurferOptions["peaks"] | undefined;
    const duration = options.duration as number | undefined;
    const normalize = options.normalize as boolean | undefined;

    useEffect(() => {
      if (!containerRef.current) return;

      const ws = WaveSurfer.create({
        ...WAVESURFER_DEFAULTS,
        url,
        peaks,
        duration,
        height,
        barWidth,
        barGap,
        barHeight,
        barRadius,
        minPxPerSec,
        normalize,
        cursorWidth,
        dragToSeek,
        media,
        plugins: optionsRef.current.plugins,
        waveColor: resolvedWaveColor,
        progressColor: resolvedProgressColor,
        container: containerRef.current,
      });

      wsRef.current = ws;

      // Subscribe to all events via ref — always calls latest handler
      const eventEntries = Object.keys(eventsRef.current);
      const unsubs = eventEntries.map((name) => {
        const event = getEventName(name);
        return ws.on(event, (...args) =>
          (
            eventsRef.current[
              name as keyof OnWavesurferEvents
            ] as WavesurferEventHandler<WaveSurferEvents[typeof event]>
          )?.(ws, ...args),
        );
      });

      return () => {
        unsubs.forEach((fn) => fn());
        ws.destroy();
        wsRef.current = null;
      };
      // Only remount when these primitive options change — NOT handlers, NOT colors
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      url,
      media,
      peaks,
      duration,
      height,
      barWidth,
      barGap,
      barHeight,
      barRadius,
      minPxPerSec,
      normalize,
      cursorWidth,
      dragToSeek,
    ]);

    // ── Apply color changes imperatively — zero remount on theme switch
    useEffect(() => {
      wsRef.current?.setOptions({
        waveColor: resolvedWaveColor,
        progressColor: resolvedProgressColor,
      });
    }, [resolvedWaveColor, resolvedProgressColor]);

    // ── Hover overlay — attaches after Wavesurfer has canvases
    const [isReady, setIsReady] = useState(false);
    useEffect(() => {
      const ws = wsRef.current;
      if (!ws) return;

      setIsReady(ws.getDuration() > 0);

      const unsubs = [
        ws.on("ready", () => setIsReady(true)),
        ws.on("load", () => setIsReady(false)),
        ws.on("destroy", () => setIsReady(false)),
      ];
      return () => unsubs.forEach((fn) => fn());
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wsRef.current]);

    useEffect(() => {
      const ws = wsRef.current;
      if (!ws || !isReady) return;

      const wrapper = ws.getWrapper();
      const canvases = wrapper.querySelector(".canvases");
      if (!(canvases instanceof HTMLElement)) return;

      const overlay = document.createElement("div");

      Object.assign(overlay.style, {
        position: "absolute",
        inset: "0 auto 0 0",
        width: "0px",
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: "1",
      });

      const syncHoverBars = () => {
        const nextCanvases = wrapper.querySelector(".canvases");
        if (!(nextCanvases instanceof HTMLElement)) return;

        overlay.replaceChildren();
        const wrapperWidth = wrapper.getBoundingClientRect().width;
        const clonedBars = copyWaveCanvases(nextCanvases);
        Object.assign(clonedBars.style, {
          width: `${wrapperWidth}px`,
          filter: "brightness(1.75)",
          opacity: "1",
          pointerEvents: "none",
        });
        overlay.appendChild(clonedBars);
      };

      const handlePointerMove = (event: PointerEvent) => {
        if (!overlay.firstChild) syncHoverBars();

        const rect = wrapper.getBoundingClientRect();
        const nextWidth = Math.max(
          0,
          Math.min(rect.width, event.clientX - rect.left),
        );
        overlay.style.width = `${nextWidth}px`;
      };

      const handlePointerLeave = () => {
        overlay.style.width = "0px";
      };

      syncHoverBars();
      wrapper.insertBefore(overlay, wrapper.querySelector(".progress"));
      wrapper.addEventListener("pointermove", handlePointerMove);
      wrapper.addEventListener("pointerleave", handlePointerLeave);
      hoverOverlayRef.current = overlay;

      return () => {
        wrapper.removeEventListener("pointermove", handlePointerMove);
        wrapper.removeEventListener("pointerleave", handlePointerLeave);
        overlay.remove();
        if (hoverOverlayRef.current === overlay) {
          hoverOverlayRef.current = null;
        }
      };
    }, [isReady]);

    return (
      <div
        className={className}
        style={{ position: "relative" }}
      >
        <div ref={containerRef} />
      </div>
    );
  },
  (prev, next) => {
    // Only remount when structural audio options change — ignore handlers and className
      const STRUCTURAL_KEYS = [
        "url",
        "media",
        "peaks",
        "duration",
        "height",
        "barWidth",
      "barHeight",
      "barGap",
      "barRadius",
      "minPxPerSec",
      "normalize",
      "cursorWidth",
      "dragToSeek",
      "waveColor",
      "progressColor",
    ];
    return STRUCTURAL_KEYS.every(
      (k) =>
        prev[k as keyof WavesurferProps] === next[k as keyof WavesurferProps],
    );
  },
);

export default WavesurferPlayer;

// ─── Hook ────────────────────────────────────────────────────────────────────
export function useWavesurfer({
  container,
  waveColor = WAVESURFER_DEFAULTS.waveColor,
  progressColor = WAVESURFER_DEFAULTS.progressColor,
  ...options
}: Omit<WaveSurferOptions, "container"> & {
  container: RefObject<HTMLDivElement | null>;
}) {
  const resolvedWaveColor = useCssVar(waveColor as string);
  const resolvedProgressColor = useCssVar(progressColor as string);
  const [wavesurfer, setWavesurfer] = useState<WaveSurfer | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const url = options.url as string | undefined;
  const height =
    (options.height as number | undefined) ?? WAVESURFER_DEFAULTS.height;
  const barWidth =
    (options.barWidth as number | undefined) ?? WAVESURFER_DEFAULTS.barWidth;
  const barGap =
    (options.barGap as number | undefined) ?? WAVESURFER_DEFAULTS.barGap;
  const barRadius =
    (options.barRadius as number | undefined) ?? WAVESURFER_DEFAULTS.barRadius;
  const minPxPerSec =
    (options.minPxPerSec as number | undefined) ??
    WAVESURFER_DEFAULTS.minPxPerSec;

  useEffect(() => {
    if (!container.current) return;
    const ws = WaveSurfer.create({
      ...WAVESURFER_DEFAULTS,
      ...options,
      waveColor: resolvedWaveColor,
      progressColor: resolvedProgressColor,
      container: container.current,
    });
    setWavesurfer(ws);
    const unsubs = [
      ws.on("load", () => {
        setIsReady(false);
        setIsPlaying(false);
        setCurrentTime(0);
      }),
      ws.on("ready", () => {
        setIsReady(true);
      }),
      ws.on("play", () => {
        setIsPlaying(true);
      }),
      ws.on("pause", () => {
        setIsPlaying(false);
      }),
      ws.on("timeupdate", () => {
        setCurrentTime(ws.getCurrentTime());
      }),
      ws.on("destroy", () => {
        setIsReady(false);
        setIsPlaying(false);
      }),
    ];
    return () => {
      unsubs.forEach((fn) => fn());
      ws.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, height, barWidth, barGap, barRadius, minPxPerSec]);

  useEffect(() => {
    wavesurfer?.setOptions({
      waveColor: resolvedWaveColor,
      progressColor: resolvedProgressColor,
    });
  }, [wavesurfer, resolvedWaveColor, resolvedProgressColor]);

  return { wavesurfer, isReady, isPlaying, currentTime };
}

// ─── CSS var resolver ────────────────────────────────────────────────────────
export function useCssVar(value: string): string {
  const [resolved, setResolved] = useState(value);

  useEffect(() => {
    const match = value.match(/^var\((--[^)]+)\)$/);
    if (!match) {
      setResolved(value);
      return;
    }

    const varName = match[1];
    const resolve = () => {
      const raw = getComputedStyle(document.documentElement)
        .getPropertyValue(varName)
        .trim();
      const isHsl = /^[\d.]+ [\d.]+% [\d.]+%$/.test(raw);
      setResolved(raw ? (isHsl ? `hsl(${raw})` : raw) : value);
    };

    resolve();
    const observer = new MutationObserver(resolve);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    return () => observer.disconnect();
  }, [value]);

  return resolved;
}
