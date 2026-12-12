"use client";

import { useRef, useState, type FormEvent } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  cn,
  formatDurationBadge,
  formatTimestamp,
  getSpeakerColor,
} from "@/lib/format";
import type {
  ActionItemCreate,
  ActionItemOut,
  ActionItemUpdate,
  MeetingDetailOut,
  Priority,
} from "@/lib/types";

type LeftTab = "summary" | "chapters" | "actions" | "speakers";

interface SummaryPanelProps {
  meeting: MeetingDetailOut;
  activeChapterId: string | null;
  onSeek: (seconds: number) => void;
  onCreateActionItem: (payload: ActionItemCreate) => Promise<void>;
  onUpdateActionItem: (itemId: string, payload: ActionItemUpdate) => Promise<void>;
  onDeleteActionItem: (itemId: string) => Promise<void>;
}

const SENTIMENT_STYLES: Record<string, string> = {
  positive:
    "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  neutral:
    "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  mixed:
    "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  concerned:
    "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
};

const PRIORITY_STYLES: Record<string, string> = {
  high: "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  medium:
    "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  low: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
};

export function SummaryPanel({
  meeting,
  activeChapterId,
  onSeek,
  onCreateActionItem,
  onUpdateActionItem,
  onDeleteActionItem,
}: SummaryPanelProps) {
  const [activeTab, setActiveTab] = useState<LeftTab>("summary");
  const [newDesc, setNewDesc] = useState("");
  const [newAssignee, setNewAssignee] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [addingItem, setAddingItem] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editAssignee, setEditAssignee] = useState("");
  const [editPriority, setEditPriority] = useState<Priority>("medium");

  const summaryRef = useRef<HTMLDivElement>(null);
  const chaptersRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const speakersRef = useRef<HTMLDivElement>(null);

  const jumpToSection = (tab: LeftTab) => {
    setActiveTab(tab);
    const map = {
      summary: summaryRef.current,
      chapters: chaptersRef.current,
      actions: actionsRef.current,
      speakers: speakersRef.current,
    };
    map[tab]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const completedCount = meeting.action_items.filter(
    (item) => item.is_completed
  ).length;

  const handleAddAction = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newDesc.trim();
    if (!cleaned || addingItem) return;
    setAddingItem(true);
    try {
      await onCreateActionItem({
        description: cleaned,
        assignee_name: newAssignee.trim() || null,
        priority: newPriority,
      });
      setNewDesc("");
      setNewAssignee("");
      setNewPriority("medium");
    } finally {
      setAddingItem(false);
    }
  };

  const startEdit = (item: ActionItemOut) => {
    setEditingId(item.id);
    setEditDesc(item.description);
    setEditAssignee(item.assignee_name || "");
    const p = item.priority as Priority;
    setEditPriority(p === "high" || p === "low" ? p : "medium");
  };

  const saveEdit = async (itemId: string) => {
    const trimmed = editDesc.trim();
    if (!trimmed) return;
    await onUpdateActionItem(itemId, {
      description: trimmed,
      assignee_name: editAssignee.trim() || null,
      priority: editPriority,
    });
    setEditingId(null);
  };

  const sentimentClass =
    SENTIMENT_STYLES[meeting.sentiment.toLowerCase()] || SENTIMENT_STYLES.neutral;

  return (
    <section className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl flex flex-col min-w-0 max-w-full min-h-0 overflow-hidden h-full">
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 pt-3 pb-2.5 border-b border-slate-200 dark:border-[#27272E] shrink-0 overflow-x-auto no-print">
        {(
          [
            { id: "summary", label: "AI Summary" },
            { id: "chapters", label: "Chapters" },
            { id: "actions", label: "Action Items" },
            { id: "speakers", label: "Speakers" },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => jumpToSection(tab.id)}
              className={cn(
                "h-7 px-2 sm:px-2.5 rounded-lg text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors",
                active
                  ? "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] font-semibold"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <div ref={summaryRef} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              AI Summary
            </h2>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border text-[11px] font-medium capitalize",
                sentimentClass
              )}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {meeting.sentiment}
            </span>
          </div>

          <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {meeting.summary_overview || "No summary available yet."}
          </p>

          {meeting.summary_bullets.length > 0 && (
            <ul className="space-y-2 text-[13px] text-slate-800 dark:text-slate-200">
              {meeting.summary_bullets.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7A5AF8] mt-1.5 shrink-0" />
                  <span className="leading-relaxed">{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div
          ref={chaptersRef}
          className="pt-4 border-t border-slate-200 dark:border-[#27272E] space-y-2.5"
        >
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Key Topics &amp; Chapters
          </h2>
          {meeting.chapters.length === 0 ? (
            <p className="text-[12.5px] text-slate-400 dark:text-slate-500">
              No chapters generated for this meeting.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {meeting.chapters.map((chapter) => {
                const isActive = activeChapterId === chapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => onSeek(chapter.start_time_seconds)}
                    className={cn(
                      "w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex flex-col gap-1",
                      isActive
                        ? "bg-[#EDE9FE]/60 dark:bg-[#7A5AF8]/20 border-[#7A5AF8]/40"
                        : "bg-slate-50/70 dark:bg-[#111113] border-slate-200 dark:border-[#27272E] hover:bg-[#EDE9FE]/40 dark:hover:bg-[#7A5AF8]/10"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span
                        className={cn(
                          "text-[13px] font-medium",
                          isActive
                            ? "text-[#6938EF] dark:text-[#DDD6FE] font-semibold"
                            : "text-slate-900 dark:text-slate-100"
                        )}
                      >
                        {chapter.title}
                      </span>
                      <span
                        className={cn(
                          "h-5 px-2 rounded-full text-[11px] font-medium tabular-nums inline-flex items-center shrink-0",
                          isActive
                            ? "bg-[#7A5AF8] text-white"
                            : "bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE]"
                        )}
                      >
                        {formatTimestamp(chapter.start_time_seconds)}
                      </span>
                    </div>
                    {chapter.summary && (
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-snug">
                        {chapter.summary}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          ref={actionsRef}
          className="pt-4 border-t border-slate-200 dark:border-[#27272E] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              Action Items
            </h2>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {completedCount} of {meeting.action_items.length} completed
            </span>
          </div>

          <div className="space-y-2">
            {meeting.action_items.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className={cn(
                    "p-2.5 rounded-xl border transition-colors",
                    item.is_completed
                      ? "border-slate-200 dark:border-[#27272E] bg-slate-50/70 dark:bg-[#111113]/60"
                      : "border-slate-200 dark:border-[#27272E] bg-white dark:bg-[#111113]"
                  )}
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-lg border border-[#7A5AF8] bg-white dark:bg-[#18181B] text-[12.5px] text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          type="text"
                          value={editAssignee}
                          onChange={(e) => setEditAssignee(e.target.value)}
                          placeholder="Assignee"
                          className="flex-1 min-w-[90px] h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] text-[12px] text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                        <select
                          value={editPriority}
                          onChange={(e) =>
                            setEditPriority(e.target.value as Priority)
                          }
                          className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] text-[12px] text-slate-700 dark:text-slate-200"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void saveEdit(item.id)}
                          aria-label="Save action item"
                          className="h-7 px-2 rounded-lg bg-[#7A5AF8] text-white text-[12px] inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel edit"
                          className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 text-[12px]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 group">
                      <input
                        type="checkbox"
                        checked={item.is_completed}
                        onChange={(e) =>
                          void onUpdateActionItem(item.id, {
                            is_completed: e.target.checked,
                          })
                        }
                        aria-label={`Toggle ${item.description}`}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#7A5AF8] cursor-pointer shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p
                          className={cn(
                            "text-[13px] leading-snug",
                            item.is_completed
                              ? "text-slate-400 dark:text-slate-500 line-through"
                              : "text-slate-800 dark:text-slate-200"
                          )}
                        >
                          {item.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {item.assignee_name && (
                            <span className="h-5 px-2 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 inline-flex items-center">
                              {item.assignee_name}
                            </span>
                          )}
                          <span
                            className={cn(
                              "h-5 px-2 rounded-full border text-[11px] font-medium capitalize inline-flex items-center",
                              PRIORITY_STYLES[item.priority] ||
                                PRIORITY_STYLES.medium
                            )}
                          >
                            {item.priority}
                          </span>
                          {item.due_date && (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              Due {item.due_date}
                            </span>
                          )}
                          {item.source_timestamp_seconds !== null && (
                            <button
                              type="button"
                              onClick={() =>
                                onSeek(item.source_timestamp_seconds ?? 0)
                              }
                              className="h-5 px-2 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] hover:bg-[#7A5AF8] hover:text-white text-[11px] font-medium tabular-nums inline-flex items-center transition-colors"
                            >
                              {formatTimestamp(item.source_timestamp_seconds)}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 opacity-75 sm:opacity-45 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          title="Edit action item"
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteActionItem(item.id)}
                          title="Delete action item"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddAction} className="space-y-2 no-print">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="+ Add action item"
                className="flex-1 h-8 px-3 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl text-[12.5px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8]"
              />
              <button
                type="submit"
                disabled={!newDesc.trim() || addingItem}
                aria-label="Add action item"
                className="h-8 px-2.5 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] disabled:opacity-40 text-white text-[12px] font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            {newDesc.trim() && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newAssignee}
                  onChange={(e) => setNewAssignee(e.target.value)}
                  placeholder="Assignee (optional)"
                  className="flex-1 h-7 px-2.5 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-lg text-[12px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#7A5AF8]"
                />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as Priority)}
                  className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-[12px] text-slate-700 dark:text-slate-200"
                >
                  <option value="low">Low priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="high">High priority</option>
                </select>
              </div>
            )}
          </form>
        </div>

        <div
          ref={speakersRef}
          className="pt-4 border-t border-slate-200 dark:border-[#27272E] space-y-3"
        >
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Speaker Talk-Time
          </h2>
          {meeting.participants.length === 0 ? (
            <p className="text-[12.5px] text-slate-400 dark:text-slate-500">
              No speaker talk-time data available.
            </p>
          ) : (
            <div className="space-y-3">
              {meeting.participants.map((speaker) => (
                <div key={speaker.id}>
                  <div className="flex justify-between text-[12px] mb-1">
                    <span className="text-slate-800 dark:text-slate-200 font-medium truncate">
                      {speaker.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {Math.round(speaker.talk_percentage)}% (
                      {formatDurationBadge(speaker.talk_time_seconds)})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(2, speaker.talk_percentage))}%`,
                        backgroundColor: getSpeakerColor(
                          speaker.name,
                          speaker.avatar_color
                        ),
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
