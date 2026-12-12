"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import {
  deleteMeeting,
  downloadMeetingExport,
  listMeetings,
  listTags,
} from "@/lib/api";
import {
  cn,
  getDatePresetFrom,
  type DatePreset,
} from "@/lib/format";
import type {
  MeetingListItemOut,
  MeetingSort,
  TagWithCountOut,
} from "@/lib/types";
import { useToast } from "@/components/ui/ToastProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useWorkspace } from "@/components/layout/WorkspaceContext";
import { MeetingCard } from "@/components/meetings/MeetingCard";
import { EditMeetingModal } from "@/components/meetings/EditMeetingModal";

const CHANNELS = ["All Meetings", "My Meetings", "Uploads"] as const;

function MeetingsLibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { openCreate, refreshKey } = useWorkspace();

  const urlChannel = searchParams.get("channel") || "All Meetings";
  const urlTag = searchParams.get("tag") || "All";

  const [channel, setChannel] = useState<string>(urlChannel);
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [participantFilter, setParticipantFilter] = useState<string>("");
  const [activeTag, setActiveTag] = useState<string>(urlTag);
  const [sort, setSort] = useState<MeetingSort>("recent");
  const [searchQuery, setSearchQuery] = useState("");

  const [meetings, setMeetings] = useState<MeetingListItemOut[]>([]);
  const [tags, setTags] = useState<TagWithCountOut[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingMeeting, setEditingMeeting] =
    useState<MeetingListItemOut | null>(null);
  const [deletingMeeting, setDeletingMeeting] =
    useState<MeetingListItemOut | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setChannel(urlChannel);
  }, [urlChannel]);

  useEffect(() => {
    setActiveTag(urlTag);
  }, [urlTag]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meetingData, tagData] = await Promise.all([
        listMeetings({
          q: searchQuery || undefined,
          channel,
          participant: participantFilter || undefined,
          tag: activeTag !== "All" ? activeTag : undefined,
          date_from: getDatePresetFrom(datePreset),
          sort,
        }),
        listTags(),
      ]);
      setMeetings(meetingData);
      setTags(tagData);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load meetings"
      );
    } finally {
      setLoading(false);
    }
  }, [
    activeTag,
    channel,
    datePreset,
    participantFilter,
    searchQuery,
    sort,
    toast,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchAll();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fetchAll, refreshKey]);

  const participantOptions = useMemo(() => {
    const names = new Set<string>();
    for (const m of meetings) {
      for (const p of m.participants) {
        names.add(p.name);
      }
    }
    if (participantFilter) names.add(participantFilter);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [meetings, participantFilter]);

  const handleChannelChange = (nextChannel: string) => {
    setChannel(nextChannel);
    const params = new URLSearchParams(searchParams.toString());
    if (nextChannel === "All Meetings") {
      params.delete("channel");
    } else {
      params.set("channel", nextChannel);
    }
    const qs = params.toString();
    router.replace(`/meetings${qs ? `?${qs}` : ""}`);
  };

  const handleExport = async (meeting: MeetingListItemOut) => {
    try {
      await downloadMeetingExport(meeting.id, "md", meeting.title);
      toast.success("Exported meeting as Markdown");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to export meeting"
      );
    }
  };

  const confirmDelete = async () => {
    if (!deletingMeeting) return;
    setDeleting(true);
    try {
      await deleteMeeting(deletingMeeting.id);
      setMeetings((prev) => prev.filter((m) => m.id !== deletingMeeting.id));
      toast.success("Meeting deleted");
      setDeletingMeeting(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete meeting"
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-[22px] font-semibold text-slate-900 dark:text-slate-100">
              {channel}
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {meetings.length}
            </span>
          </div>

          <div
            role="tablist"
            className="flex items-center gap-1 bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] p-1 rounded-xl w-fit"
          >
            {CHANNELS.map((ch) => {
              const active = channel === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleChannelChange(ch)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap",
                    active
                      ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  )}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by title or transcript..."
                  className="h-8 w-44 sm:w-48 xl:w-56 pl-8 pr-3 bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl text-[12.5px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8]"
                />
              </div>

              <label className="inline-flex items-center gap-1.5 h-8 px-2.5 bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl text-[12px] font-medium text-slate-700 dark:text-slate-200">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <select
                  aria-label="Filter by date"
                  value={datePreset}
                  onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                  className="bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="all" className="dark:bg-[#18181B]">
                    Date: All time
                  </option>
                  <option value="7d" className="dark:bg-[#18181B]">
                    Last 7 days
                  </option>
                  <option value="30d" className="dark:bg-[#18181B]">
                    Last 30 days
                  </option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 h-8 px-2.5 bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl text-[12px] font-medium text-slate-700 dark:text-slate-200">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <select
                  aria-label="Filter by participant"
                  value={participantFilter}
                  onChange={(e) => setParticipantFilter(e.target.value)}
                  className="bg-transparent focus:outline-none cursor-pointer max-w-[140px]"
                >
                  <option value="" className="dark:bg-[#18181B]">
                    All participants
                  </option>
                  {participantOptions.map((name) => (
                    <option
                      key={name}
                      value={name}
                      className="dark:bg-[#18181B]"
                    >
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="inline-flex items-center gap-1.5 h-8 px-2.5 bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl text-[12px] font-medium text-slate-700 dark:text-slate-200 shrink-0">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="Sort meetings"
                value={sort}
                onChange={(e) => setSort(e.target.value as MeetingSort)}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="recent" className="dark:bg-[#18181B]">
                  Sort: Most Recent
                </option>
                <option value="oldest" className="dark:bg-[#18181B]">
                  Sort: Oldest First
                </option>
                <option value="duration" className="dark:bg-[#18181B]">
                  Sort: Longest Duration
                </option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTag("All")}
              className={cn(
                "h-7 px-3 rounded-full border text-[12px] font-medium transition-colors",
                activeTag === "All"
                  ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] border-[#7A5AF8]/40"
                  : "bg-white dark:bg-[#1A1138] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              )}
            >
              All Topics
            </button>
            {tags.map((tag) => {
              const selected = activeTag.toLowerCase() === tag.name.toLowerCase();
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setActiveTag(selected ? "All" : tag.name)}
                  className={cn(
                    "h-7 px-3 rounded-full border text-[12px] font-medium transition-colors inline-flex items-center gap-1.5",
                    selected
                      ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] border-[#7A5AF8]/40"
                      : "bg-white dark:bg-[#1A1138] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  )}
                >
                  <span>{tag.name}</span>
                  <span className="text-[10.5px] opacity-70 tabular-nums">
                    {tag.meeting_count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-20 rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] animate-pulse"
              />
            ))}
          </div>
        ) : meetings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A1138] p-12 text-center space-y-3">
            <p className="text-[15px] font-medium text-slate-800 dark:text-slate-200">
              No meetings match your filters
            </p>
            <p className="text-[13px] text-slate-500 dark:text-slate-400">
              Try clearing active filters or upload a new meeting transcript.
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setDatePreset("all");
                  setParticipantFilter("");
                  setActiveTag("All");
                  handleChannelChange("All Meetings");
                }}
                className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="h-9 px-4 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                New Meeting
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {meetings.map((meeting) => (
              <MeetingCard
                key={meeting.id}
                meeting={meeting}
                onEdit={(item) => setEditingMeeting(item)}
                onExport={(item) => void handleExport(item)}
                onDelete={(item) => setDeletingMeeting(item)}
              />
            ))}
          </div>
        )}
      </div>

      <EditMeetingModal
        open={Boolean(editingMeeting)}
        meeting={editingMeeting}
        onClose={() => setEditingMeeting(null)}
        onSaved={() => void fetchAll()}
      />

      <ConfirmDialog
        open={Boolean(deletingMeeting)}
        title="Delete meeting?"
        description={`"${deletingMeeting?.title ?? ""}" and its transcript, action items, and AskFred history will be permanently removed.`}
        loading={deleting}
        onCancel={() => setDeletingMeeting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </main>
  );
}

export default function MeetingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 p-8 text-[13px] text-slate-500">
          Loading meetings library...
        </div>
      }
    >
      <MeetingsLibraryContent />
    </Suspense>
  );
}
