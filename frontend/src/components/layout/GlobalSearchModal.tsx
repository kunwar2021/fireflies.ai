"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  FileText,
  Loader2,
  MessageSquareQuote,
  Search,
  X,
} from "lucide-react";
import { globalSearch } from "@/lib/api";
import { formatDurationBadge, formatMeetingDate, formatTimestamp } from "@/lib/format";
import type { GlobalSearchOut } from "@/lib/types";
import { useWorkspace } from "./WorkspaceContext";

function HighlightedText({ text, query }: { text: string; query: string }) {
  const clean = query.trim();
  if (!clean) return <>{text}</>;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === clean.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-amber-200/80 dark:bg-amber-500/30 text-slate-900 dark:text-amber-100 px-0.5 rounded"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

export function GlobalSearchModal() {
  const router = useRouter();
  const { isSearchOpen, initialSearchQuery, closeSearch } = useWorkspace();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setQuery(initialSearchQuery);
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setError(null);
    }
  }, [isSearchOpen, initialSearchQuery]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSearch();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isSearchOpen, closeSearch]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const data = await globalSearch(trimmed, 15);
        if (!cancelled) {
          setResults(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Search failed");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isSearchOpen, query]);

  const hasResults = useMemo(() => {
    if (!results) return false;
    return results.meetings.length > 0 || results.segments.length > 0;
  }, [results]);

  if (!isSearchOpen) return null;

  const navigateTo = (href: string) => {
    closeSearch();
    router.push(href);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 backdrop-blur-[2px] pt-16 sm:pt-24 p-4"
      onClick={closeSearch}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 h-14 border-b border-slate-200 dark:border-[#27272E] shrink-0">
          <Search className="w-[18px] h-[18px] text-[#7A5AF8] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across meeting titles, summaries, speakers, and transcripts..."
            className="flex-1 bg-transparent text-[14px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {loading && (
            <Loader2 className="w-4 h-4 text-[#7A5AF8] animate-spin shrink-0" />
          )}
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {!query.trim() && (
            <div className="py-10 text-center space-y-2">
              <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
                Type a keyword, speaker name, or topic to search all meetings
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                {["latency", "SCIM", "onboarding", "budget"].map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => setQuery(hint)}
                    className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12px] text-slate-600 dark:text-slate-300 hover:border-[#7A5AF8]/50 hover:text-[#7A5AF8] transition-colors"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-[13px] text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {query.trim() && !loading && results && !hasResults && (
            <div className="py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
              No matching meetings or transcript segments found for &ldquo;{query}&rdquo;.
            </div>
          )}

          {results && results.meetings.length > 0 && (
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Meetings ({results.meetings.length})</span>
              </div>
              {results.meetings.map((meeting) => (
                <button
                  key={meeting.id}
                  type="button"
                  onClick={() => navigateTo(`/meetings/${meeting.id}`)}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#EDE9FE]/60 dark:hover:bg-[#7A5AF8]/15 transition-colors flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#7A5AF8] dark:group-hover:text-[#C4B5FD] truncate">
                      <HighlightedText text={meeting.title} query={query} />
                    </div>
                    <div className="text-[12px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {formatMeetingDate(meeting.meeting_date)} • {meeting.channel}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                    {formatDurationBadge(meeting.duration_seconds)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results && results.segments.length > 0 && (
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                <MessageSquareQuote className="w-3.5 h-3.5" />
                <span>Transcript Matches ({results.segments.length})</span>
              </div>
              {results.segments.map((seg) => (
                <button
                  key={seg.segment_id}
                  type="button"
                  onClick={() =>
                    navigateTo(
                      `/meetings/${seg.meeting_id}?t=${Math.floor(seg.start_time_seconds)}`
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#EDE9FE]/60 dark:hover:bg-[#7A5AF8]/15 transition-colors space-y-1 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-slate-800 dark:text-slate-200 group-hover:text-[#7A5AF8] dark:group-hover:text-[#C4B5FD] truncate">
                      {seg.meeting_title}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] text-[11px] font-medium tabular-nums shrink-0">
                      <Clock className="w-3 h-3" />
                      {formatTimestamp(seg.start_time_seconds)}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {seg.speaker_name}:{" "}
                    </span>
                    <HighlightedText text={seg.text} query={query} />
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#111113] border-t border-slate-200 dark:border-[#27272E] flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
          <span>Click a transcript match to jump directly to its timestamp</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
