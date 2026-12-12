"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronDown,
  Download,
  Pencil,
  Printer,
  Trash2,
} from "lucide-react";
import {
  cn,
  formatDurationBadge,
  formatMeetingDate,
  getInitials,
  getSpeakerColor,
} from "@/lib/format";
import type { ExportFormat, MeetingDetailOut } from "@/lib/types";

export interface PanelVisibility {
  summary: boolean;
  transcript: boolean;
  askFred: boolean;
}

interface MeetingSubHeaderProps {
  meeting: MeetingDetailOut;
  panels: PanelVisibility;
  onTogglePanel: (key: keyof PanelVisibility) => void;
  onUpdateTitle: (newTitle: string) => Promise<void>;
  onOpenEdit: () => void;
  onExport: (format: ExportFormat) => void;
  onPrintPdf: () => void;
  onDelete: () => void;
}

export function MeetingSubHeader({
  meeting,
  panels,
  onTogglePanel,
  onUpdateTitle,
  onOpenEdit,
  onExport,
  onPrintPdf,
  onDelete,
}: MeetingSubHeaderProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(meeting.title);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitleDraft(meeting.title);
  }, [meeting.title]);

  useEffect(() => {
    if (!exportOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [exportOpen]);

  const commitTitle = async () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === meeting.title) {
      setTitleDraft(meeting.title);
      return;
    }
    await onUpdateTitle(trimmed);
  };

  const visibleParticipants = meeting.participants.slice(0, 4);

  return (
    <div className="bg-white dark:bg-[#18181B] border-b border-slate-200 dark:border-[#27272E] px-4 sm:px-6 py-3 shrink-0 no-print">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-1.5">
        <Link
          href="/meetings"
          className="hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          Meetings
        </Link>
        <span>/</span>
        <span className="text-slate-600 dark:text-slate-300 truncate">
          {meeting.title}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {editingTitle ? (
            <input
              autoFocus
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  void commitTitle();
                } else if (e.key === "Escape") {
                  setTitleDraft(meeting.title);
                  setEditingTitle(false);
                }
              }}
              className="text-[19px] sm:text-[21px] font-semibold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-[#111113] border border-[#7A5AF8] rounded-lg px-2 py-0.5 focus:outline-none w-full sm:w-auto sm:min-w-[260px] max-w-full"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              title="Click to rename meeting"
              className="text-left text-[19px] sm:text-[21px] font-semibold text-slate-900 dark:text-slate-100 hover:text-[#7A5AF8] dark:hover:text-[#C4B5FD] transition-colors truncate max-w-full sm:max-w-xl"
            >
              {meeting.title}
            </button>
          )}

          <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-slate-50 dark:bg-[#111113] border border-slate-200 dark:border-slate-700 text-[12px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {formatMeetingDate(meeting.meeting_date)} •{" "}
              {formatDurationBadge(meeting.duration_seconds)}
            </span>
          </span>

          <div className="flex items-center gap-1.5 flex-wrap">
            {visibleParticipants.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1.5 h-7 pl-1 pr-2.5 rounded-full bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 text-[12px] text-slate-700 dark:text-slate-200"
              >
                <span
                  style={{
                    backgroundColor: getSpeakerColor(p.name, p.avatar_color),
                  }}
                  className="w-5 h-5 rounded-full text-white text-[10px] font-semibold flex items-center justify-center"
                >
                  {getInitials(p.name)}
                </span>
                <span className="max-w-[96px] truncate">{p.name}</span>
              </div>
            ))}
            {meeting.participants.length > 4 && (
              <span className="text-[12px] text-slate-500 dark:text-slate-400 px-1">
                +{meeting.participants.length - 4}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenEdit}
              className="h-7 px-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 max-w-full flex-wrap">
          <div className="inline-flex items-center max-w-full overflow-x-auto bg-slate-100 dark:bg-[#111113] p-0.5 rounded-xl border border-slate-200 dark:border-[#27272E]">
            {(
              [
                { key: "summary", label: "Summary" },
                { key: "transcript", label: "Transcript" },
                { key: "askFred", label: "AskFred" },
              ] as const
            ).map((item) => {
              const active = panels[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onTogglePanel(item.key)}
                  className={cn(
                    "h-7 px-2 sm:px-2.5 rounded-lg text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap transition-colors",
                    active
                      ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] font-semibold"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="relative" ref={exportRef}>
            <button
              type="button"
              onClick={() => setExportOpen((prev) => !prev)}
              className="h-8 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {exportOpen && (
              <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] shadow-xl py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExport("md");
                  }}
                  className="w-full text-left px-3 py-1.5 text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>Markdown</span>
                  <span className="text-[11px] text-slate-400">.MD</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExport("txt");
                  }}
                  className="w-full text-left px-3 py-1.5 text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>Plain Text</span>
                  <span className="text-[11px] text-slate-400">.TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExport("json");
                  }}
                  className="w-full text-left px-3 py-1.5 text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>JSON Data</span>
                  <span className="text-[11px] text-slate-400">.JSON</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-[#27272E]" />
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onPrintPdf();
                  }}
                  className="w-full text-left px-3 py-1.5 text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Printer className="w-3.5 h-3.5 text-slate-400" />
                    Print / PDF
                  </span>
                  <span className="text-[11px] text-slate-400">.PDF</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onDelete}
            title="Delete meeting"
            aria-label="Delete meeting"
            className="w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
