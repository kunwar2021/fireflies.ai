"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Clock,
  ListChecks,
  Plus,
  Sparkles,
  Video,
} from "lucide-react";
import { listMeetings } from "@/lib/api";
import {
  formatDurationBadge,
  formatMeetingDate,
  getInitials,
  getSpeakerColor,
} from "@/lib/format";
import type { MeetingListItemOut } from "@/lib/types";
import { useWorkspace } from "@/components/layout/WorkspaceContext";

const HERO_PROMPTS = [
  { label: "Search roadmap decisions", query: "roadmap" },
  { label: "Find open SCIM blockers", query: "SCIM" },
  { label: "Review Acme Corp feedback", query: "Acme" },
];

export default function HomePage() {
  const { openSearch, openCreate, refreshKey } = useWorkspace();
  const [meetings, setMeetings] = useState<MeetingListItemOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroInput, setHeroInput] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listMeetings({ sort: "recent" })
      .then((data) => {
        if (!cancelled) setMeetings(data);
      })
      .catch(() => {
        if (!cancelled) setMeetings([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const kpis = useMemo(() => {
    const totalMeetings = meetings.length;
    const openActionItems = meetings.reduce(
      (sum, m) => sum + m.pending_action_items_count,
      0
    );
    const totalSeconds = meetings.reduce(
      (sum, m) => sum + m.duration_seconds,
      0
    );
    const hours = (totalSeconds / 3600).toFixed(1);
    return { totalMeetings, openActionItems, hours };
  }, [meetings]);

  const recentMeetings = meetings.slice(0, 6);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    openSearch(heroInput.trim());
  };

  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <section className="bg-white dark:bg-[#131620] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col gap-4 shadow-sm">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#EDE9FE] dark:bg-[#7C3AED]/20 text-[#7C3AED] dark:text-[#C4B5FD] flex items-center justify-center">
                <Sparkles className="w-4.5 h-4.5" />
              </div>
              <div>
                <h1 className="text-[18px] font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                  AskFred Workspace Search
                </h1>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                  Search decisions, action items, and spoken quotes across every meeting
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="h-8 px-3 rounded-xl border border-[#7C3AED]/30 bg-[#EDE9FE]/60 dark:bg-[#7C3AED]/20 text-[#6D28D9] dark:text-[#DDD6FE] text-[12.5px] font-medium hover:bg-[#EDE9FE] inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Upload or Create
            </button>
          </div>

          <form onSubmit={handleHeroSearch} className="relative">
            <Sparkles className="w-4 h-4 text-[#7C3AED] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={heroInput}
              onChange={(e) => setHeroInput(e.target.value)}
              placeholder="Search across all your meetings and transcripts..."
              className="w-full h-11 pl-10 pr-24 bg-[#F8FAFC] dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-700 rounded-xl text-[14px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#EDE9FE] dark:focus:ring-[#7C3AED]/30"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-3 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[12.5px] font-medium transition-colors"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500 mr-1">
              Quick prompts:
            </span>
            {HERO_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => openSearch(item.query)}
                className="h-7 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:bg-[#EDE9FE] dark:hover:bg-[#7C3AED]/20 hover:text-[#6D28D9] dark:hover:text-[#DDD6FE] hover:border-[#7C3AED]/40 transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <section
          aria-label="Workspace Metrics"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div className="bg-white dark:bg-[#131620] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#EDE9FE] dark:bg-[#7C3AED]/20 text-[#7C3AED] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                Total Meetings
              </div>
              <div className="text-[22px] font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {loading ? "—" : `${kpis.totalMeetings} Meetings`}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#131620] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ListChecks className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                Follow-ups
              </div>
              <div className="text-[22px] font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {loading ? "—" : `${kpis.openActionItems} Open Tasks`}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#131620] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                Audio Processed
              </div>
              <div className="text-[22px] font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {loading ? "—" : `${kpis.hours} Hours`}
              </div>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              Recent Meetings
            </h2>
            <Link
              href="/meetings"
              className="text-[13px] font-medium text-[#7C3AED] dark:text-[#C4B5FD] hover:underline inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-36 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131620] animate-pulse p-4"
                />
              ))}
            </div>
          ) : recentMeetings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131620] p-10 text-center space-y-3">
              <p className="text-[14px] font-medium text-slate-700 dark:text-slate-200">
                No meetings recorded yet
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-400">
                Upload a transcript file or create a meeting note to generate AI summaries and action items.
              </p>
              <button
                type="button"
                onClick={openCreate}
                className="h-9 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                New Meeting
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recentMeetings.map((meeting) => {
                const visible = meeting.participants.slice(0, 3);
                const extra = Math.max(0, meeting.participants.length - 3);
                return (
                  <Link
                    key={meeting.id}
                    href={`/meetings/${meeting.id}`}
                    className="bg-white dark:bg-[#131620] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-[#7C3AED]/40 hover:bg-slate-50/70 dark:hover:bg-[#181C29] transition-all group"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#7C3AED] dark:group-hover:text-[#C4B5FD] line-clamp-1">
                          {meeting.title}
                        </h3>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {formatDurationBadge(meeting.duration_seconds)}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                        {formatMeetingDate(meeting.meeting_date)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex -space-x-1.5">
                        {visible.map((p) => (
                          <span
                            key={p.id}
                            title={p.name}
                            style={{
                              backgroundColor: getSpeakerColor(
                                p.name,
                                p.avatar_color
                              ),
                            }}
                            className="w-6 h-6 rounded-full text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-[#131620]"
                          >
                            {getInitials(p.name)}
                          </span>
                        ))}
                        {extra > 0 && (
                          <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-[#131620]">
                            +{extra}
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#EDE9FE] dark:bg-[#7C3AED]/20 text-[#6D28D9] dark:text-[#DDD6FE] whitespace-nowrap">
                        {meeting.channel}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
