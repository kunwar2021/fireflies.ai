"use client";

import {
  Fragment,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Scissors,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  cn,
  formatTimestamp,
  getInitials,
  getSpeakerColor,
} from "@/lib/format";
import type {
  AnnotationKind,
  ParticipantOut,
  TranscriptSegmentOut,
} from "@/lib/types";

interface TranscriptPanelProps {
  segments: TranscriptSegmentOut[];
  participants: ParticipantOut[];
  activeSegmentId: string | null;
  isPlaying: boolean;
  onSeek: (seconds: number) => void;
  onToggleHighlight: (segment: TranscriptSegmentOut) => Promise<void>;
  onAddAnnotation: (
    segmentId: string,
    kind: AnnotationKind,
    content: string
  ) => Promise<void>;
  onDeleteAnnotation: (annotationId: string, segmentId: string) => Promise<void>;
}

function HighlightMatches({ text, query }: { text: string; query: string }) {
  const clean = query.trim();
  if (!clean) return <>{text}</>;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === clean.toLowerCase() ? (
          <mark
            key={i}
            className="bg-amber-200/80 dark:bg-amber-500/35 text-slate-900 dark:text-amber-100 px-0.5 rounded"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  );
}

export function TranscriptPanel({
  segments,
  participants,
  activeSegmentId,
  isPlaying,
  onSeek,
  onToggleHighlight,
  onAddAnnotation,
  onDeleteAnnotation,
}: TranscriptPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);
  const [matchCursor, setMatchCursor] = useState(0);
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>("ALL");

  const [composerSegmentId, setComposerSegmentId] = useState<string | null>(null);
  const [composerKind, setComposerKind] = useState<AnnotationKind>("comment");
  const [composerText, setComposerText] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);

  const segmentRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const speakerNames = useMemo(() => {
    const seen = new Set<string>();
    for (const seg of segments) {
      seen.add(seg.speaker_name);
    }
    return Array.from(seen);
  }, [segments]);

  const speakerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of participants) {
      map.set(p.name, p.avatar_color);
    }
    return map;
  }, [participants]);

  const filteredSegments = useMemo(() => {
    if (selectedSpeaker === "ALL") return segments;
    return segments.filter((seg) => seg.speaker_name === selectedSpeaker);
  }, [segments, selectedSpeaker]);

  const matchingIds = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return [];
    return filteredSegments
      .filter(
        (seg) =>
          seg.text.toLowerCase().includes(q) ||
          seg.speaker_name.toLowerCase().includes(q)
      )
      .map((seg) => seg.id);
  }, [filteredSegments, deferredQuery]);

  useEffect(() => {
    setMatchCursor(0);
  }, [deferredQuery, selectedSpeaker]);

  useEffect(() => {
    if (matchingIds.length === 0) return;
    const targetId = matchingIds[matchCursor];
    if (targetId && segmentRefs.current[targetId]) {
      segmentRefs.current[targetId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [matchCursor, matchingIds]);

  useEffect(() => {
    if (!isPlaying || !activeSegmentId) return;
    segmentRefs.current[activeSegmentId]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [activeSegmentId, isPlaying]);

  const stepMatch = (delta: number) => {
    if (matchingIds.length === 0) return;
    setMatchCursor(
      (prev) => (prev + delta + matchingIds.length) % matchingIds.length
    );
  };

  const openComposer = (segmentId: string, kind: AnnotationKind) => {
    if (composerSegmentId === segmentId && composerKind === kind) {
      setComposerSegmentId(null);
      setComposerText("");
      return;
    }
    setComposerSegmentId(segmentId);
    setComposerKind(kind);
    setComposerText("");
  };

  const handleSubmitAnnotation = async (e: FormEvent, segmentId: string) => {
    e.preventDefault();
    const cleaned = composerText.trim();
    if (!cleaned || submittingNote) return;
    setSubmittingNote(true);
    try {
      await onAddAnnotation(segmentId, composerKind, cleaned);
      setComposerSegmentId(null);
      setComposerText("");
    } finally {
      setSubmittingNote(false);
    }
  };

  return (
    <section className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl flex flex-col min-h-0 overflow-hidden h-full">
      <div className="p-4 border-b border-slate-200 dark:border-[#27272E] space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Transcript
          </h2>

          <div className="flex items-center gap-1.5 flex-1 max-w-xs min-w-[200px]">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search transcript..."
                className="w-full h-8 pl-8 pr-16 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl text-[12.5px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8]"
              />
              {searchQuery.trim() && (
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {matchingIds.length > 0
                    ? `${matchCursor + 1} of ${matchingIds.length}`
                    : "0 of 0"}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => stepMatch(-1)}
              disabled={matchingIds.length === 0}
              aria-label="Previous match"
              className="w-7 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepMatch(1)}
              disabled={matchingIds.length === 0}
              aria-label="Next match"
              className="w-7 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedSpeaker("ALL")}
            className={cn(
              "h-7 px-2.5 rounded-full border text-[12px] font-medium whitespace-nowrap transition-colors",
              selectedSpeaker === "ALL"
                ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 border-[#7A5AF8] text-[#6938EF] dark:text-[#DDD6FE]"
                : "bg-white dark:bg-[#111113] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            )}
          >
            All Speakers
          </button>
          {speakerNames.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedSpeaker(name)}
              className={cn(
                "h-7 px-2.5 rounded-full border text-[12px] font-medium whitespace-nowrap transition-colors",
                selectedSpeaker === name
                  ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 border-[#7A5AF8] text-[#6938EF] dark:text-[#DDD6FE]"
                  : "bg-white dark:bg-[#111113] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              )}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
        {filteredSegments.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-slate-400 dark:text-slate-500">
            No transcript segments available for this filter.
          </div>
        ) : (
          filteredSegments.map((segment) => {
            const isActive = activeSegmentId === segment.id;
            const isMatchedCurrent =
              matchingIds.length > 0 && matchingIds[matchCursor] === segment.id;
            const color = getSpeakerColor(
              segment.speaker_name,
              speakerColorMap.get(segment.speaker_name)
            );

            return (
              <div
                key={segment.id}
                ref={(el) => {
                  segmentRefs.current[segment.id] = el;
                }}
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 88px" }}
                className={cn(
                  "p-4 transition-colors group",
                  isActive
                    ? "bg-[#EDE9FE]/60 dark:bg-[#7A5AF8]/20 border-l-[3px] border-[#7A5AF8]"
                    : segment.is_highlighted
                    ? "bg-amber-50/60 dark:bg-amber-950/20 border-l-[3px] border-amber-400"
                    : "hover:bg-slate-50/80 dark:hover:bg-slate-800/30",
                  isMatchedCurrent && "ring-1 ring-inset ring-amber-400"
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      style={{ backgroundColor: color }}
                      className="w-6 h-6 rounded-full text-white text-[10px] font-semibold flex items-center justify-center shrink-0"
                    >
                      {getInitials(segment.speaker_name)}
                    </span>
                    <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {segment.speaker_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSeek(segment.start_time_seconds)}
                      className="text-[11.5px] font-medium text-[#7A5AF8] dark:text-[#C4B5FD] hover:underline tabular-nums shrink-0"
                    >
                      {formatTimestamp(segment.start_time_seconds)}
                    </button>
                    {isActive && (
                      <span className="h-4 px-1.5 rounded bg-[#7A5AF8] text-white text-[10px] font-medium inline-flex items-center shrink-0">
                        {isPlaying ? "Playing" : "Active"}
                      </span>
                    )}
                  </div>

                  <div
                    className={cn(
                      "flex items-center gap-1 transition-opacity no-print shrink-0",
                      segment.is_highlighted || composerSegmentId === segment.id
                        ? "opacity-100"
                        : "opacity-75 sm:opacity-45 group-hover:opacity-100 group-focus-within:opacity-100"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleHighlight(segment)}
                      title={
                        segment.is_highlighted
                          ? "Remove highlight"
                          : "Highlight line"
                      }
                      aria-label="Highlight segment"
                      className={cn(
                        "p-1 rounded-lg transition-colors",
                        segment.is_highlighted
                          ? "text-amber-600 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-900/40"
                          : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      )}
                    >
                      <Bookmark
                        className="w-3.5 h-3.5"
                        fill={segment.is_highlighted ? "currentColor" : "none"}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => openComposer(segment.id, "comment")}
                      title="Add comment"
                      aria-label="Add comment"
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openComposer(segment.id, "soundbite")}
                      title="Clip soundbite"
                      aria-label="Clip soundbite"
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-[13.5px] text-slate-800 dark:text-slate-200 leading-relaxed pl-8">
                  <HighlightMatches text={segment.text} query={deferredQuery} />
                </p>

                {segment.annotations.length > 0 && (
                  <div className="pl-8 mt-2.5 space-y-1.5">
                    {segment.annotations.map((ann) => (
                      <div
                        key={ann.id}
                        className={cn(
                          "rounded-lg border px-2.5 py-1.5 text-[12px] flex items-start justify-between gap-2",
                          ann.kind === "soundbite"
                            ? "border-[#7A5AF8]/30 bg-[#EDE9FE]/50 dark:bg-[#7A5AF8]/15 text-slate-800 dark:text-slate-200"
                            : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111113] text-slate-700 dark:text-slate-300"
                        )}
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[11px] uppercase tracking-wide text-[#7A5AF8] dark:text-[#C4B5FD] mr-1.5">
                            {ann.kind === "soundbite" ? "Soundbite" : "Comment"} •{" "}
                            {ann.author_name}:
                          </span>
                          <span>{ann.content}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void onDeleteAnnotation(ann.id, segment.id)
                          }
                          aria-label="Delete annotation"
                          className="text-slate-400 hover:text-rose-500 p-0.5 shrink-0 no-print"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {composerSegmentId === segment.id && (
                  <form
                    onSubmit={(e) => void handleSubmitAnnotation(e, segment.id)}
                    className="pl-8 mt-2.5 flex items-center gap-2 no-print"
                  >
                    <input
                      autoFocus
                      type="text"
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      placeholder={
                        composerKind === "soundbite"
                          ? "Name or note for this soundbite clip..."
                          : "Add a team comment on this line..."
                      }
                      className="flex-1 h-8 px-2.5 rounded-lg border border-[#7A5AF8] bg-white dark:bg-[#111113] text-[12.5px] text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!composerText.trim() || submittingNote}
                      className="h-8 px-3 rounded-lg bg-[#7A5AF8] hover:bg-[#6938EF] disabled:opacity-50 text-white text-[12px] font-medium"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setComposerSegmentId(null);
                        setComposerText("");
                      }}
                      className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
