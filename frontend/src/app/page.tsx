"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  AudioLines,
  Bot,
  CheckCircle2,
  Clock,
  Hash,
  MessageSquareText,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { getMeeting, listMeetings, listTags, updateActionItem } from "@/lib/api";
import {
  cn,
  formatDurationBadge,
  formatMeetingDate,
  getInitials,
  getSpeakerColor,
} from "@/lib/format";
import type { MeetingListItemOut, TagWithCountOut } from "@/lib/types";
import { useWorkspace } from "@/components/layout/WorkspaceContext";
import { useSettings } from "@/hooks/useSettings";
import { useToast } from "@/components/ui/ToastProvider";
import {
  HomeTasksWidget,
  type HomeTaskItem,
} from "@/components/home/HomeTasksWidget";

const HERO_PROMPTS = [
  { label: "Roadmap decisions", query: "roadmap" },
  { label: "SCIM blockers", query: "SCIM" },
  { label: "Acme Corp feedback", query: "Acme" },
  { label: "Latency drop", query: "latency" },
];

const FEED_CHANNELS = ["All Meetings", "My Meetings", "Uploads"] as const;

const SENTIMENT_BADGE: Record<string, string> = {
  positive:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900",
  neutral:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  mixed:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900",
  concerned:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900",
};

export default function HomePage() {
  const { openSearch, openCreate, refreshKey } = useWorkspace();
  const { settings } = useSettings();
  const toast = useToast();

  const [meetings, setMeetings] = useState<MeetingListItemOut[]>([]);
  const [tags, setTags] = useState<TagWithCountOut[]>([]);
  const [tasks, setTasks] = useState<HomeTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [heroInput, setHeroInput] = useState("");
  const [feedChannel, setFeedChannel] =
    useState<(typeof FEED_CHANNELS)[number]>("All Meetings");

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setTasksLoading(true);
    try {
      const [meetingList, tagList] = await Promise.all([
        listMeetings({ sort: "recent" }),
        listTags().catch(() => []),
      ]);
      setMeetings(meetingList);
      setTags(tagList);
      setLoading(false);

      const topMeetings = meetingList.slice(0, 4);
      if (topMeetings.length === 0) {
        setTasks([]);
        setTasksLoading(false);
        return;
      }

      const details = await Promise.all(
        topMeetings.map((m) => getMeeting(m.id).catch(() => null))
      );
      const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
      const collected: HomeTaskItem[] = [];
      for (const detail of details) {
        if (!detail) continue;
        for (const item of detail.action_items) {
          collected.push({ ...item, meeting_title: detail.title });
        }
      }
      collected.sort((a, b) => {
        if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
        return (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
      });
      setTasks(collected);
    } catch {
      setMeetings([]);
      setTasks([]);
      setLoading(false);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace, refreshKey]);

  const stats = useMemo(() => {
    const totalMeetings = meetings.length;
    const openTasks = meetings.reduce(
      (sum, m) => sum + m.pending_action_items_count,
      0
    );
    const totalHours = (
      meetings.reduce((sum, m) => sum + m.duration_seconds, 0) / 3600
    ).toFixed(1);
    return { totalMeetings, openTasks, totalHours };
  }, [meetings]);

  const feedMeetings = useMemo(() => {
    if (feedChannel === "All Meetings") return meetings;
    return meetings.filter(
      (m) => m.channel.toLowerCase() === feedChannel.toLowerCase()
    );
  }, [meetings, feedChannel]);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    openSearch(heroInput.trim());
  };

  const handleToggleTask = async (task: HomeTaskItem) => {
    const nextDone = !task.is_completed;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, is_completed: nextDone } : t))
    );
    try {
      await updateActionItem(task.id, { is_completed: nextDone });
      toast.success(nextDone ? "Action item completed" : "Action item reopened");
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, is_completed: !nextDone } : t
        )
      );
      toast.error(
        err instanceof Error ? err.message : "Failed to update action item"
      );
    }
  };

  const firstName = (settings.displayName || "Elena").split(" ")[0];

  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-7">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        <section className="bg-white dark:bg-[#1A1138] border border-slate-200 dark:border-[#2E2356] rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h1 className="text-[20px] font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                Welcome back, {firstName}
              </h1>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {loading
                  ? "Loading workspace activity..."
                  : `${stats.totalMeetings} meetings recorded · ${stats.openTasks} open action items · ${stats.totalHours}h transcribed`}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={openCreate}
                className="h-9 px-3.5 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload or Paste Transcript
              </button>
              <Link
                href="/live-bot"
                className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#100730] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <Bot className="w-3.5 h-3.5 text-[#7A5AF8]" />
                Add to Live Call
              </Link>
            </div>
          </div>

          <form onSubmit={handleHeroSearch} className="relative">
            <Sparkles className="w-4 h-4 text-[#7A5AF8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={heroInput}
              onChange={(e) => setHeroInput(e.target.value)}
              placeholder="AskFred or search across meetings, speakers, and spoken lines..."
              className="w-full h-11 pl-10 pr-24 bg-[#F8FAFC] dark:bg-[#100730] border border-slate-200 dark:border-slate-700 rounded-xl text-[13.5px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8] focus:ring-2 focus:ring-[#EDE9FE] dark:focus:ring-[#7A5AF8]/30"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-3.5 rounded-lg bg-slate-900 dark:bg-[#7A5AF8] hover:bg-slate-800 dark:hover:bg-[#6938EF] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500 mr-0.5">
              Try asking:
            </span>
            {HERO_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => openSearch(item.query)}
                className="h-7 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#100730] text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:bg-[#EDE9FE] dark:hover:bg-[#7A5AF8]/20 hover:text-[#6938EF] dark:hover:text-[#DDD6FE] hover:border-[#7A5AF8]/40 transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-8 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                  Meeting Feed
                </h2>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-0.5">
                  {FEED_CHANNELS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setFeedChannel(ch)}
                      className={cn(
                        "h-7 px-2.5 rounded-md text-[12px] font-medium transition-colors",
                        feedChannel === ch
                          ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE]"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                      )}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <Link
                href="/meetings"
                className="text-[13px] font-medium text-[#7A5AF8] dark:text-[#C4B5FD] hover:underline inline-flex items-center gap-1"
              >
                <span>Open Notebook</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-36 rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] animate-pulse p-4"
                  />
                ))}
              </div>
            ) : feedMeetings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A1138] p-10 text-center space-y-3">
                <p className="text-[14px] font-medium text-slate-700 dark:text-slate-200">
                  No meetings in {feedChannel}
                </p>
                <p className="text-[13px] text-slate-500 dark:text-slate-400">
                  Upload a transcript file or create a meeting note to generate AI summaries and action items.
                </p>
                <button
                  type="button"
                  onClick={openCreate}
                  className="h-9 px-4 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  New Meeting
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {feedMeetings.slice(0, 6).map((meeting) => {
                  const visible = meeting.participants.slice(0, 4);
                  const extra = Math.max(0, meeting.participants.length - 4);
                  const pendingTasks =
                    meeting.pending_action_items_count > 0
                      ? meeting.pending_action_items_count
                      : meeting.action_items_count;

                  return (
                    <Link
                      key={meeting.id}
                      href={`/meetings/${meeting.id}`}
                      className="block bg-white dark:bg-[#1A1138] border border-slate-200 dark:border-[#2E2356] rounded-xl p-4 sm:p-5 hover:border-[#7A5AF8]/45 hover:bg-slate-50/60 dark:hover:bg-[#21183E] transition-all group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#7A5AF8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                            <AudioLines className="w-4.5 h-4.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#7A5AF8] dark:group-hover:text-[#C4B5FD] transition-colors">
                                {meeting.title}
                              </h3>
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-full border text-[11px] font-medium capitalize",
                                  SENTIMENT_BADGE[meeting.sentiment] ??
                                    SENTIMENT_BADGE.neutral
                                )}
                              >
                                {meeting.sentiment}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5 text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                              <span>{formatMeetingDate(meeting.meeting_date)}</span>
                              <span className="text-slate-300 dark:text-slate-700">
                                •
                              </span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Clock className="w-3 h-3" />
                                {formatDurationBadge(meeting.duration_seconds)}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">
                                •
                              </span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <MessageSquareText className="w-3 h-3" />
                                {meeting.segment_count} lines
                              </span>
                            </div>
                          </div>
                        </div>

                        <span className="hidden sm:inline-flex items-center gap-1 text-[12px] font-medium text-slate-400 group-hover:text-[#7A5AF8] dark:group-hover:text-[#C4B5FD] shrink-0 transition-colors">
                          Open notes
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      {meeting.summary_overview && (
                        <p className="mt-3 text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 pl-12">
                          {meeting.summary_overview}
                        </p>
                      )}

                      <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-[#2E2356]/80 flex items-center justify-between gap-3 flex-wrap pl-12">
                        <div className="flex items-center gap-2 min-w-0">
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
                                className="w-6 h-6 rounded-full text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-[#1A1138]"
                              >
                                {getInitials(p.name)}
                              </span>
                            ))}
                            {extra > 0 && (
                              <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-[#1A1138]">
                                +{extra}
                              </span>
                            )}
                          </div>
                          <span className="text-[12px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                            {meeting.participants.map((p) => p.name.split(" ")[0]).join(", ")}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {meeting.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag.id}
                              className="px-2 py-0.5 rounded-full bg-slate-50 dark:bg-[#100730] border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                            >
                              {tag.name}
                            </span>
                          ))}
                          <span className="px-2 py-0.5 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#6938EF] dark:text-[#DDD6FE] text-[11px] font-medium inline-flex items-center gap-1 tabular-nums">
                            <CheckCircle2 className="w-3 h-3" />
                            {pendingTasks} {pendingTasks === 1 ? "task" : "tasks"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="xl:col-span-4 flex flex-col gap-4">
            <HomeTasksWidget
              tasks={tasks}
              loading={tasksLoading}
              onToggleTask={(t) => void handleToggleTask(t)}
            />

            <section className="bg-white dark:bg-[#1A1138] border border-slate-200 dark:border-[#2E2356] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Hash className="w-4 h-4 text-[#7A5AF8]" />
                  <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                    Topic Trackers
                  </h2>
                </div>
                <Link
                  href="/topics"
                  className="text-[12px] font-medium text-[#7A5AF8] dark:text-[#C4B5FD] hover:underline"
                >
                  Explore
                </Link>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tags.slice(0, 10).map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/meetings?tag=${encodeURIComponent(tag.name)}`}
                    className="h-7 px-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#100730] hover:border-[#7A5AF8]/45 hover:bg-[#EDE9FE] dark:hover:bg-[#7A5AF8]/20 text-[12px] font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{tag.name}</span>
                    <span className="text-[10.5px] text-slate-400 tabular-nums">
                      {tag.meeting_count}
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            <section className="bg-white dark:bg-[#1A1138] border border-slate-200 dark:border-[#2E2356] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Puzzle className="w-4 h-4 text-[#7A5AF8]" />
                  <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                    Calendar & Live Capture
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10.5px] font-medium">
                  Coming Soon
                </span>
              </div>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Auto-join Zoom, Google Meet, and Teams calls with real-time transcription and CRM sync.
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <Link
                  href="/integrations"
                  className="text-[12px] font-medium text-[#7A5AF8] dark:text-[#C4B5FD] hover:underline"
                >
                  View integrations
                </Link>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <Link
                  href="/live-bot"
                  className="text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:underline"
                >
                  Configure live bot
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
