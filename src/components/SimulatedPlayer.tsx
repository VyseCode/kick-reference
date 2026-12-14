"use client";

import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/primitives";
import { MaximizeIcon, PauseIcon, PlayIcon, VolumeIcon } from "@/components/icons";

export function SimulatedPlayer({
  gradient,
  title,
  isLive,
  viewerCount,
}: {
  gradient: string;
  title: string;
  isLive: boolean;
  viewerCount: number;
}) {
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing || !isLive) return;
    const t = window.setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => window.clearInterval(t);
  }, [playing, isLive]);

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  function toggleFullscreen() {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  }

  return (
    <div ref={wrapRef} className="group/player relative aspect-video w-full overflow-hidden rounded-lg bg-black">
      <div
        className={`player-gradient absolute inset-0 bg-gradient-to-br ${gradient} ${playing ? "" : "[animation-play-state:paused]"}`}
        aria-hidden
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.55)_100%)]" aria-hidden />
      <div className="absolute left-3 top-3 flex items-center gap-2">
        {isLive ? <Badge tone="live">LIVE</Badge> : <Badge tone="neutral">OFFLINE</Badge>}
        <Badge tone="warn">Simulated stream — no real video</Badge>
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
        <p className="max-w-lg truncate text-lg font-bold text-white drop-shadow sm:text-2xl">{title}</p>
        <p className="text-sm text-white/80">
          {isLive ? `${viewerCount.toLocaleString()} watching (simulated)` : "This channel is offline (simulated)."}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setPlaying((v) => !v)}
        aria-label={playing ? "Pause simulated stream" : "Play simulated stream"}
        className="absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      >
        {!playing ? (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/60 text-white">
            <PlayIcon size={30} />
          </span>
        ) : null}
      </button>
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2.5 pt-8 opacity-100 transition-opacity sm:opacity-0 sm:group-hover/player:opacity-100">
        <button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => setPlaying((v) => !v)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white hover:bg-white/15"
        >
          {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
        </button>
        <button
          type="button"
          aria-label={muted ? "Unmute (simulated)" : "Mute (simulated)"}
          aria-pressed={!muted}
          onClick={() => setMuted((v) => !v)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white hover:bg-white/15"
        >
          <VolumeIcon size={18} />
        </button>
        <span className="text-xs font-medium tabular-nums text-white/90">
          {mm}:{ss} <span className="text-white/50">/ simulated</span>
        </span>
        <span className="ml-auto hidden text-[11px] text-white/60 sm:block">Streamly simulated player</span>
        <button
          type="button"
          aria-label="Toggle fullscreen"
          onClick={toggleFullscreen}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white hover:bg-white/15"
        >
          <MaximizeIcon size={17} />
        </button>
      </div>
    </div>
  );
}
