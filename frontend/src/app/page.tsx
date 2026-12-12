"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUp,
  AudioLines,
  ChevronDown,
  Clock,
  Layers,
  Mail,
  Mic,
  Plus,
  Sparkles,
  UploadCloud,
  Video,
  X,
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

export default function HomePage() {
  const { openSearch, openCreate, refreshKey } = useWorkspace();
  const [prompt, setPrompt] = useState("");
  const [meetings, setMeetings] = useState<MeetingListItemOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerVisible, setBannerVisible] = useState(true);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    openSearch(prompt.trim());
  };

  return (
    <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 flex flex-col justify-between">
      <div className="max-w-[740px] w-full mx-auto pt-8 sm:pt-14 flex flex-col items-center gap-7">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-slate-900 dark:text-white text-center">
          How can I help you today?
        </h1>

        <form
          onSubmit={handleSubmit}
          className="w-full bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#2A2A32] focus-within:border-[#7A5AF8] rounded-2xl p-3.5 shadow-sm transition-colors"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask, find, or tell me what to do next"
            className="w-full bg-transparent text-[14.5px] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none px-1 pb-5"
          />

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openCreate}
                title="Upload transcript"
                aria-label="Upload transcript"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-[#232329] text-slate-500 dark:text-zinc-400 flex items-center justify-center transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
              <Link
                href="/topics"
                title="Topic Trackers"
                aria-label="Topic Trackers"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-[#232329] text-slate-500 dark:text-zinc-400 flex items-center justify-center transition-colors"
              >
                <Layers className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openSearch(prompt.trim() || "roadmap")}
                className="h-8 px-2.5 rounded-lg text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#232329] inline-flex items-center gap-1 transition-colors"
              >
                <span>Auto</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <Link
                href="/live-bot"
                title="Voice Capture (Coming Soon)"
                aria-label="Voice Capture"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-[#232329] text-slate-500 dark:text-zinc-400 flex items-center justify-center transition-colors"
              >
                <Mic className="w-4 h-4" />
              </Link>

              <button
                type="submit"
                aria-label="Ask or search meetings"
                className="w-8 h-8 rounded-lg bg-[#6D5EF9] hover:bg-[#5E4DF2] text-white flex items-center justify-center transition-colors"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>

        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            href="/integrations"
            className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] hover:border-[#7A5AF8]/50 rounded-xl p-3.5 flex flex-col gap-2.5 transition-colors group"
          >
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 group-hover:text-[#7A5AF8] transition-colors">
                Connect Gmail
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-zinc-500">
                Sort & draft replies
              </div>
            </div>
          </Link>

          <Link
            href="/integrations"
            className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] hover:border-[#7A5AF8]/50 rounded-xl p-3.5 flex flex-col gap-2.5 transition-colors group"
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 group-hover:text-[#7A5AF8] transition-colors">
                Connect your tools
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-zinc-500">
                Let Fred do more
              </div>
            </div>
          </Link>

          <Link
            href="/live-bot"
            className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] hover:border-[#7A5AF8]/50 rounded-xl p-3.5 flex flex-col gap-2.5 transition-colors group"
          >
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <Video className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 group-hover:text-[#7A5AF8] transition-colors">
                Connect Zoom
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-zinc-500">
                Capture every call
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={openCreate}
            className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] hover:border-[#7A5AF8]/60 rounded-xl p-3.5 flex flex-col gap-2.5 text-left transition-colors group"
          >
            <div className="w-8 h-8 rounded-lg bg-[#7A5AF8]/15 text-[#A78BFA] flex items-center justify-center">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 group-hover:text-[#7A5AF8] transition-colors">
                Upload recording
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-zinc-500">
                Get instant AI notes
              </div>
            </div>
          </button>
        </div>

        <section className="w-full pt-2 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-slate-500 dark:text-zinc-400">
              Recent Meetings ({loading ? "…" : meetings.length})
            </span>
            <Link
              href="/meetings"
              className="text-[12.5px] font-medium text-[#7A5AF8] hover:underline inline-flex items-center gap-1"
            >
              <span>View all meetings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-20 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#242429] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {meetings.slice(0, 4).map((meeting) => (
                <Link
                  key={meeting.id}
                  href={`/meetings/${meeting.id}`}
                  className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] hover:border-[#7A5AF8]/50 rounded-xl px-3.5 py-3 flex items-center justify-between gap-3 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#7A5AF8]/15 text-[#8B6DFF] flex items-center justify-center shrink-0">
                      <AudioLines className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 group-hover:text-[#7A5AF8] truncate transition-colors">
                        {meeting.title}
                      </div>
                      <div className="text-[11.5px] text-slate-500 dark:text-zinc-500 flex items-center gap-2 tabular-nums">
                        <span>{formatMeetingDate(meeting.meeting_date)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDurationBadge(meeting.duration_seconds)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex -space-x-1.5 shrink-0">
                    {meeting.participants.slice(0, 3).map((p) => (
                      <span
                        key={p.id}
                        title={p.name}
                        style={{
                          backgroundColor: getSpeakerColor(
                            p.name,
                            p.avatar_color
                          ),
                        }}
                        className="w-5 h-5 rounded-full text-white text-[9px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-[#18181B]"
                      >
                        {getInitials(p.name)}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {bannerVisible && (
        <div className="max-w-[660px] w-full mx-auto mt-8 bg-gradient-to-r from-[#1D1B36] to-[#171722] border border-[#2F2A54] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Sparkles className="w-4 h-4 text-[#8B6DFF] shrink-0" />
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-white">
                Meet your Personal Assistant
              </div>
              <div className="text-[12px] text-zinc-400 truncate">
                Stay ahead with meeting notes, transcripts, and action items.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/meetings"
              className="text-[12.5px] font-medium text-[#8B6DFF] hover:text-[#A78BFA] transition-colors"
            >
              Manage
            </Link>
            <button
              type="button"
              onClick={() => setBannerVisible(false)}
              aria-label="Dismiss assistant banner"
              className="text-zinc-500 hover:text-zinc-300 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
