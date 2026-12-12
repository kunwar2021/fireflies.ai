"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Clock, ListChecks } from "lucide-react";
import { cn, formatTimestamp } from "@/lib/format";
import type { ActionItemOut } from "@/lib/types";

export interface HomeTaskItem extends ActionItemOut {
  meeting_title: string;
}

interface HomeTasksWidgetProps {
  tasks: HomeTaskItem[];
  loading: boolean;
  onToggleTask: (task: HomeTaskItem) => void;
}

const PRIORITY_STYLES: Record<string, string> = {
  high: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  medium: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  low: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

export function HomeTasksWidget({
  tasks,
  loading,
  onToggleTask,
}: HomeTasksWidgetProps) {
  const openCount = tasks.filter((t) => !t.is_completed).length;

  return (
    <section className="bg-white dark:bg-[#1A1138] border border-slate-200 dark:border-[#2E2356] rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2E2356] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#7A5AF8] dark:text-[#C4B5FD] flex items-center justify-center">
            <ListChecks className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            Action Items
          </h2>
        </div>
        <span className="text-[11.5px] font-medium px-2 py-0.5 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#6938EF] dark:text-[#DDD6FE] tabular-nums">
          {openCount} open
        </span>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {loading ? (
          <div className="p-4 space-y-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="p-6 text-center text-[12.5px] text-slate-500 dark:text-slate-400">
            All caught up — no pending action items.
          </div>
        ) : (
          tasks.slice(0, 6).map((task) => {
            const href =
              task.source_timestamp_seconds !== null
                ? `/meetings/${task.meeting_id}?t=${Math.floor(task.source_timestamp_seconds)}`
                : `/meetings/${task.meeting_id}`;

            return (
              <div
                key={task.id}
                className="px-4 py-3 flex items-start gap-2.5 hover:bg-slate-50/80 dark:hover:bg-[#21183E] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task)}
                  aria-label={
                    task.is_completed ? "Reopen action item" : "Complete action item"
                  }
                  className={cn(
                    "mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors",
                    task.is_completed
                      ? "bg-[#7A5AF8] border-[#7A5AF8] text-white"
                      : "border-slate-300 dark:border-slate-600 hover:border-[#7A5AF8]"
                  )}
                >
                  {task.is_completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                </button>

                <div className="flex-1 min-w-0 space-y-1">
                  <p
                    className={cn(
                      "text-[12.5px] leading-snug",
                      task.is_completed
                        ? "line-through text-slate-400 dark:text-slate-500"
                        : "text-slate-800 dark:text-slate-200 font-medium"
                    )}
                  >
                    {task.description}
                  </p>

                  <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
                    {task.assignee_name && (
                      <span className="text-slate-600 dark:text-slate-400 font-medium">
                        {task.assignee_name}
                      </span>
                    )}
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded capitalize font-medium",
                        PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.medium
                      )}
                    >
                      {task.priority}
                    </span>
                    {task.source_timestamp_seconds !== null && (
                      <Link
                        href={href}
                        className="inline-flex items-center gap-0.5 text-[#7A5AF8] dark:text-[#C4B5FD] hover:underline tabular-nums"
                      >
                        <Clock className="w-3 h-3" />
                        {formatTimestamp(task.source_timestamp_seconds)}
                      </Link>
                    )}
                    <Link
                      href={href}
                      className="text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 truncate max-w-[150px] inline-flex items-center gap-0.5"
                    >
                      <span className="truncate">{task.meeting_title}</span>
                      <ArrowUpRight className="w-3 h-3 shrink-0" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-[#100730]/60 border-t border-slate-100 dark:border-[#2E2356] flex items-center justify-between">
        <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
          Synced from recent calls
        </span>
        <Link
          href="/meetings"
          className="text-[12px] font-medium text-[#7A5AF8] dark:text-[#C4B5FD] hover:underline"
        >
          Manage all
        </Link>
      </div>
    </section>
  );
}
