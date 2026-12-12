"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Hash, Loader2 } from "lucide-react";
import { listMeetings, listTags } from "@/lib/api";
import { formatDurationBadge, formatMeetingDate } from "@/lib/format";
import type { MeetingListItemOut, TagWithCountOut } from "@/lib/types";
import { useWorkspace } from "@/components/layout/WorkspaceContext";

export default function TopicsPage() {
  const { refreshKey } = useWorkspace();
  const [tags, setTags] = useState<TagWithCountOut[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [meetings, setMeetings] = useState<MeetingListItemOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMeetings, setLoadingMeetings] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listTags()
      .then((data) => {
        if (cancelled) return;
        setTags(data);
        if (data.length > 0) {
          setSelectedTag((prev) => prev ?? data[0].name);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!selectedTag) {
      setMeetings([]);
      return;
    }
    let cancelled = false;
    setLoadingMeetings(true);
    listMeetings({ tag: selectedTag, sort: "recent" })
      .then((data) => {
        if (!cancelled) setMeetings(data);
      })
      .finally(() => {
        if (!cancelled) setLoadingMeetings(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTag, refreshKey]);

  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold text-slate-900 dark:text-slate-100">
              Topic Trackers
            </h1>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
              Track recurring themes, projects, and customer topics across your workspace
            </p>
          </div>
          {selectedTag && (
            <Link
              href={`/meetings?tag=${encodeURIComponent(selectedTag)}`}
              className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A1138] text-[13px] font-medium text-[#7A5AF8] dark:text-[#C4B5FD] hover:bg-[#EDE9FE]/50 inline-flex items-center gap-1.5"
            >
              <span>Open in Library</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-[13px] text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#7A5AF8]" />
            Loading topic trackers...
          </div>
        ) : tags.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A1138] p-10 text-center text-[13.5px] text-slate-500">
            No topic tags found yet. Add tags when creating or editing a meeting.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {tags.map((tag) => {
              const active = selectedTag === tag.name;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setSelectedTag(tag.name)}
                  className={`text-left rounded-xl border p-4 transition-all ${
                    active
                      ? "border-[#7A5AF8] bg-[#EDE9FE]/60 dark:bg-[#7A5AF8]/20 shadow-sm"
                      : "border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] hover:border-[#7A5AF8]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-white"
                      style={{ backgroundColor: tag.color || "#7A5AF8" }}
                    >
                      <Hash className="w-3.5 h-3.5" />
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      {tag.meeting_count}
                    </span>
                  </div>
                  <div className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {tag.name}
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    {tag.meeting_count === 1 ? "1 meeting" : `${tag.meeting_count} meetings`}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {selectedTag && (
          <section className="space-y-3 pt-2">
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              Meetings tagged &ldquo;{selectedTag}&rdquo;
            </h2>
            {loadingMeetings ? (
              <div className="text-[13px] text-slate-400">
                Loading matching meetings...
              </div>
            ) : meetings.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-6 text-[13px] text-slate-500">
                No meetings currently tagged with {selectedTag}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {meetings.map((m) => (
                  <Link
                    key={m.id}
                    href={`/meetings/${m.id}`}
                    className="block rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-4 hover:border-[#7A5AF8]/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[14.5px] font-semibold text-slate-900 dark:text-slate-100">
                        {m.title}
                      </span>
                      <span className="text-[11.5px] font-medium text-slate-500 tabular-nums">
                        {formatDurationBadge(m.duration_seconds)}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                      {formatMeetingDate(m.meeting_date)} — {m.summary_overview}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
