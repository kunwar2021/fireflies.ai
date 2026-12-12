"use client";

import { useEffect, useMemo } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import type { AudioSyncState } from "@/hooks/useAudioSync";
import { cn, formatTimestamp } from "@/lib/format";
import type { ChapterOut } from "@/lib/types";

interface AudioPlayerBarProps {
  audio: AudioSyncState;
  chapters: ChapterOut[];
}

const BAR_COUNT = 44;
const WAVEFORM_HEIGHTS = Array.from({ length: BAR_COUNT }, (_, i) => {
  const wave = Math.sin(i * 0.62) * 26 + Math.cos(i * 1.15) * 18;
  return Math.round(Math.min(96, Math.max(26, 56 + wave)));
});

export function AudioPlayerBar({ audio, chapters }: AudioPlayerBarProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      audio.togglePlay();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [audio]);

  const progressRatio =
    audio.duration > 0 ? audio.currentTime / audio.duration : 0;
  const playedBars = Math.round(progressRatio * BAR_COUNT);

  const chapterBarIndices = useMemo(() => {
    const set = new Set<number>();
    for (const ch of chapters) {
      if (audio.duration <= 0) continue;
      const idx = Math.min(
        BAR_COUNT - 1,
        Math.max(0, Math.round((ch.start_time_seconds / audio.duration) * BAR_COUNT))
      );
      set.add(idx);
    }
    return set;
  }, [chapters, audio.duration]);

  return (
    <footer className="min-h-[72px] sm:h-[72px] shrink-0 bg-white dark:bg-[#18181B] border-t border-slate-200 dark:border-[#27272E] px-3 sm:px-5 py-2 sm:py-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 no-print">
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={() => audio.skip(-10)}
          title="Rewind 10 seconds"
          className="w-9 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white text-[12px] font-medium tabular-nums transition-colors"
        >
          -10s
        </button>

        <button
          type="button"
          onClick={audio.togglePlay}
          aria-label={audio.isPlaying ? "Pause playback" : "Start playback"}
          className="w-10 h-10 rounded-full bg-[#7A5AF8] hover:bg-[#6938EF] text-white flex items-center justify-center transition-all active:scale-95 shadow-sm"
        >
          {audio.isPlaying ? (
            <Pause className="w-[18px] h-[18px] fill-current" />
          ) : (
            <Play className="w-[18px] h-[18px] fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => audio.skip(10)}
          title="Forward 10 seconds"
          className="w-9 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white text-[12px] font-medium tabular-nums transition-colors"
        >
          +10s
        </button>
      </div>

      <div className="order-3 sm:order-none w-full sm:w-auto sm:flex-1 min-w-0 grid grid-cols-[repeat(44,minmax(0,1fr))] items-center gap-[1.5px] md:gap-[2px] lg:gap-[2.5px] h-8 sm:h-9 overflow-hidden select-none">
        {WAVEFORM_HEIGHTS.map((height, idx) => {
          const isPlayed = idx < playedBars;
          const isChapter = chapterBarIndices.has(idx);
          const barTime = ((idx + 0.5) / BAR_COUNT) * audio.duration;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => audio.seek(barTime)}
              title={`Seek to ${formatTimestamp(barTime)}`}
              aria-label={`Seek to ${formatTimestamp(barTime)}`}
              style={{ height: `${height}%` }}
              className={cn(
                "w-full rounded-full transition-colors cursor-pointer",
                isPlayed
                  ? "bg-[#7A5AF8]"
                  : "bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600",
                isChapter && "ring-1 ring-[#C4B5FD] dark:ring-[#7A5AF8]/70"
              )}
            />
          );
        })}
      </div>

      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        <span className="text-[12.5px] font-medium text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
          {formatTimestamp(audio.currentTime)}{" "}
          <span className="text-slate-400 dark:text-slate-500">
            / {formatTimestamp(audio.duration)}
          </span>
        </span>

        <button
          type="button"
          onClick={audio.cycleSpeed}
          title="Cycle playback speed"
          className="h-7 px-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111113] hover:bg-[#EDE9FE] dark:hover:bg-[#7A5AF8]/25 hover:text-[#6938EF] dark:hover:text-[#DDD6FE] text-[12px] font-medium text-slate-700 dark:text-slate-200 tabular-nums transition-colors"
        >
          {audio.speed}x
        </button>

        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={audio.toggleMute}
            aria-label={audio.isMuted ? "Unmute" : "Mute"}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          >
            {audio.isMuted || audio.volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={audio.isMuted ? 0 : audio.volume}
            onChange={(e) => audio.setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="w-20 accent-[#7A5AF8] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full cursor-pointer"
          />
        </div>
      </div>
    </footer>
  );
}
