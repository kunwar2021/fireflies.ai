"use client";

import Link from "next/link";
import { CheckCircle2, Download, Pencil, Trash2 } from "lucide-react";
import {
  formatDurationBadge,
  formatMeetingDate,
  getInitials,
  getSpeakerColor,
} from "@/lib/format";
import type { MeetingListItemOut } from "@/lib/types";

interface MeetingCardProps {
  meeting: MeetingListItemOut;
  onEdit: (meeting: MeetingListItemOut) => void;
  onExport: (meeting: MeetingListItemOut) => void;
  onDelete: (meeting: MeetingListItemOut) => void;
}

export function MeetingCard({
  meeting,
  onEdit,
  onExport,
  onDelete,
}: MeetingCardProps) {
  const visibleParticipants = meeting.participants.slice(0, 4);
  const overflowCount = Math.max(0, meeting.participants.length - 4);
  const taskCount =
    meeting.pending_action_items_count > 0
      ? meeting.pending_action_items_count
      : meeting.action_items_count;

  return (
    <article className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl p-4 hover:border-[#7A5AF8]/40 hover:bg-slate-50/70 dark:hover:bg-[#202026] transition-all flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      <Link
        href={`/meetings/${meeting.id}`}
        className="flex flex-col gap-1.5 min-w-0 flex-1 group"
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#7A5AF8] dark:group-hover:text-[#C4B5FD] truncate transition-colors">
            {meeting.title}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium tabular-nums shrink-0">
            {formatDurationBadge(meeting.duration_seconds)}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[13px] text-slate-500 dark:text-slate-400 flex-wrap">
          <span>{formatMeetingDate(meeting.meeting_date)}</span>
          {meeting.speaker_count > 0 && (
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">
              •
            </span>
          )}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex -space-x-1.5">
              {visibleParticipants.map((p) => (
                <span
                  key={p.id}
                  title={p.name}
                  style={{
                    backgroundColor: getSpeakerColor(p.name, p.avatar_color),
                  }}
                  className="w-6 h-6 rounded-full text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-[#18181B]"
                >
                  {getInitials(p.name)}
                </span>
              ))}
              {overflowCount > 0 && (
                <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-[#18181B]">
                  +{overflowCount}
                </span>
              )}
            </div>
            <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {meeting.speaker_count}{" "}
              {meeting.speaker_count === 1 ? "speaker" : "speakers"}
            </span>
          </div>
        </div>
      </Link>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {meeting.tags.map((tag) => (
          <span
            key={tag.id}
            className="px-2.5 py-1 rounded-full bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-slate-700 text-[12px] font-medium text-slate-600 dark:text-slate-300"
          >
            {tag.name}
          </span>
        ))}

        <span className="px-2.5 py-1 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#6938EF] dark:text-[#DDD6FE] text-[12px] font-medium inline-flex items-center gap-1 tabular-nums">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>
            {taskCount} {taskCount === 1 ? "task" : "tasks"}
          </span>
        </span>

        <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-[#27272E]">
          <button
            type="button"
            onClick={() => onEdit(meeting)}
            title="Edit meeting"
            aria-label={`Edit ${meeting.title}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onExport(meeting)}
            title="Export Markdown"
            aria-label={`Export ${meeting.title}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(meeting)}
            title="Delete meeting"
            aria-label={`Delete ${meeting.title}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
