"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ChapterOut,
  PlaybackSpeed,
  TranscriptSegmentOut,
} from "@/lib/types";

interface UseAudioSyncOptions {
  durationSeconds: number;
  segments: TranscriptSegmentOut[];
  chapters: ChapterOut[];
  initialTime?: number;
  initialSpeed?: PlaybackSpeed;
}

export interface AudioSyncState {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  volume: number;
  isMuted: boolean;
  activeSegmentId: string | null;
  activeChapterId: string | null;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (seconds: number, autoPlay?: boolean) => void;
  skip: (deltaSeconds: number) => void;
  setSpeed: (speed: PlaybackSpeed) => void;
  cycleSpeed: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
}

const SPEEDS: PlaybackSpeed[] = [1, 1.25, 1.5, 2];

function playSeekTone(volume: number, muted: boolean) {
  if (muted || volume <= 0 || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 520;
    gain.gain.value = Math.min(0.02, (volume / 100) * 0.02);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.035);
    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 100);
  } catch {
    // Ignore browser audio policy errors
  }
}

export function useAudioSync({
  durationSeconds,
  segments,
  chapters,
  initialTime = 0,
  initialSpeed = 1,
}: UseAudioSyncOptions): AudioSyncState {
  const safeDuration = useMemo(() => {
    const maxSegEnd = segments.reduce(
      (max, seg) => Math.max(max, seg.end_time_seconds),
      0
    );
    return Math.max(1, durationSeconds, Math.ceil(maxSegEnd));
  }, [durationSeconds, segments]);

  const [currentTime, setCurrentTime] = useState<number>(() =>
    Math.min(safeDuration, Math.max(0, initialTime))
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(initialSpeed);
  const [volume, setVolumeState] = useState(80);
  const [isMuted, setIsMuted] = useState(false);

  const lastTickRef = useRef<number | null>(null);
  const speedRef = useRef<PlaybackSpeed>(speed);
  speedRef.current = speed;

  useEffect(() => {
    setSpeed(initialSpeed);
  }, [initialSpeed]);

  useEffect(() => {
    if (initialTime > 0) {
      setCurrentTime(Math.min(safeDuration, Math.max(0, initialTime)));
    }
  }, [initialTime, safeDuration]);

  useEffect(() => {
    if (!isPlaying) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const prev = lastTickRef.current ?? now;
      lastTickRef.current = now;
      const elapsedSec = ((now - prev) / 1000) * speedRef.current;

      setCurrentTime((curr) => {
        const next = curr + elapsedSec;
        if (next >= safeDuration) {
          setIsPlaying(false);
          return safeDuration;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(timer);
  }, [isPlaying, safeDuration]);

  const play = useCallback(() => {
    setCurrentTime((curr) => (curr >= safeDuration ? 0 : curr));
    setIsPlaying(true);
  }, [safeDuration]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev) {
        setCurrentTime((curr) => (curr >= safeDuration ? 0 : curr));
      }
      return !prev;
    });
  }, [safeDuration]);

  const seek = useCallback(
    (seconds: number, autoPlay = false) => {
      const clamped = Math.min(safeDuration, Math.max(0, seconds));
      setCurrentTime(clamped);
      playSeekTone(volume, isMuted);
      if (autoPlay) {
        setIsPlaying(true);
      }
    },
    [isMuted, safeDuration, volume]
  );

  const skip = useCallback(
    (deltaSeconds: number) => {
      setCurrentTime((curr) =>
        Math.min(safeDuration, Math.max(0, curr + deltaSeconds))
      );
    },
    [safeDuration]
  );

  const cycleSpeed = useCallback(() => {
    setSpeed((curr) => {
      const idx = SPEEDS.indexOf(curr);
      return SPEEDS[(idx + 1) % SPEEDS.length];
    });
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.min(100, Math.max(0, nextVolume));
    setVolumeState(clamped);
    if (clamped > 0) {
      setIsMuted(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const activeSegmentId = useMemo(() => {
    if (segments.length === 0) return null;
    const direct = segments.find(
      (seg) =>
        currentTime >= seg.start_time_seconds &&
        currentTime < seg.end_time_seconds
    );
    if (direct) return direct.id;

    let fallback: TranscriptSegmentOut | null = null;
    for (const seg of segments) {
      if (seg.start_time_seconds <= currentTime) {
        fallback = seg;
      } else {
        break;
      }
    }
    return fallback?.id ?? segments[0].id;
  }, [currentTime, segments]);

  const activeChapterId = useMemo(() => {
    if (chapters.length === 0) return null;
    const direct = chapters.find(
      (ch) =>
        currentTime >= ch.start_time_seconds && currentTime < ch.end_time_seconds
    );
    if (direct) return direct.id;

    let fallback: ChapterOut | null = null;
    for (const ch of chapters) {
      if (ch.start_time_seconds <= currentTime) {
        fallback = ch;
      } else {
        break;
      }
    }
    return fallback?.id ?? chapters[0].id;
  }, [chapters, currentTime]);

  return {
    currentTime,
    duration: safeDuration,
    isPlaying,
    speed,
    volume,
    isMuted,
    activeSegmentId,
    activeChapterId,
    play,
    pause,
    togglePlay,
    seek,
    skip,
    setSpeed,
    cycleSpeed,
    setVolume,
    toggleMute,
  };
}
