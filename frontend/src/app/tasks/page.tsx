"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Clock,
  ListChecks,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  deleteActionItem,
  getMeeting,
  listMeetings,
  updateActionItem,
} from "@/lib/api";
import { cn, formatTimestamp } from "@/lib/format";
import type { ActionItemOut } from "@/lib/types";
import { useToast } from "@/components/ui/ToastProvider";
import { useWorkspace } from "@/components/layout/WorkspaceContext";

interface TaskWithMeeting extends ActionItemOut {
  meeting_title: string;
}

type StatusFilter = "all" | "open" | "completed";
type PriorityFilter = "all" | "high" | "medium" | "low";

const PRIORITY_BADGE: Record<string, string> = {
  high: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
  medium: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  low: "bg-slate-100 text-slate-600 dark:bg-[#232329] dark:text-zinc-400 border-slate-200 dark:border-[#2E2E35]",
};

export default function TaskManagerPage() {
  const { refreshKey } = useWorkspace();
  const toast = useToast();

  const [tasks, setTasks] = useState<TaskWithMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [search, setSearch] = useState("");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const meetings = await listMeetings({ sort: "recent" });
      const details = await Promise.all(
        meetings.map((m) => getMeeting(m.id).catch(() => null))
      );
      const collected: TaskWithMeeting[] = [];
      for (const detail of details) {
        if (!detail) continue;
        for (const item of detail.action_items) {
          collected.push({ ...item, meeting_title: detail.title });
        }
      }
      const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
      collected.sort((a, b) => {
        if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
        return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1);
      });
      setTasks(collected);
    } catch {
      setTasks([]);
      toast.error("Failed to load action items");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks, refreshKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter === "open" && t.is_completed) return false;
      if (statusFilter === "completed" && !t.is_completed) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${t.description} ${t.assignee_name || ""} ${t.meeting_title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, priorityFilter, search]);

  const handleToggle = async (task: TaskWithMeeting) => {
    const nextDone = !task.is_completed;
    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id ? { ...item, is_completed: nextDone } : item
      )
    );
    try {
      await updateActionItem(task.id, { is_completed: nextDone });
      toast.success(nextDone ? "Action item completed" : "Action item reopened");
    } catch {
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id ? { ...item, is_completed: !nextDone } : item
        )
      );
      toast.error("Failed to update action item");
    }
  };

  const handleDelete = async (task: TaskWithMeeting) => {
    try {
      await deleteActionItem(task.id);
      setTasks((prev) => prev.filter((item) => item.id !== task.id));
      toast.success("Action item deleted");
    } catch {
      toast.error("Failed to delete action item");
    }
  };

  const openCount = tasks.filter((t) => !t.is_completed).length;
  const doneCount = tasks.filter((t) => t.is_completed).length;

  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-5xl mx-auto flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-[#7A5AF8]" />
              <span>Task Manager</span>
            </h1>
            <p className="text-[13px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
              {openCount} open · {doneCount} completed across all meetings
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#27272E] bg-white dark:bg-[#18181B] p-0.5">
              {(["open", "completed", "all"] as StatusFilter[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={cn(
                    "h-7 px-3 rounded-md text-[12px] font-medium capitalize transition-colors",
                    statusFilter === s
                      ? "bg-[#7A5AF8]/15 text-[#6938EF] dark:text-white"
                      : "text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
                  )}
                >
                  {s === "open" ? "Open" : s === "completed" ? "Completed" : "All"}
                </button>
              ))}
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
              aria-label="Filter by priority"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#27272E] bg-white dark:bg-[#18181B] text-[12px] text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-[#7A5AF8]"
            >
              <option value="all">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks or assignees..."
              className="h-8 w-52 px-3 rounded-lg border border-slate-200 dark:border-[#27272E] bg-white dark:bg-[#18181B] text-[12.5px] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#7A5AF8]"
            />
          </div>
        </div>

        <section className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-[13px] text-slate-500 dark:text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#7A5AF8]" />
              <span>Loading tasks across meetings...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-slate-500 dark:text-zinc-400">
              No action items match your current filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#242429]">
              {filtered.map((task) => {
                const targetUrl =
                  task.source_timestamp_seconds !== null
                    ? `/meetings/${task.meeting_id}?t=${Math.floor(task.source_timestamp_seconds)}`
                    : `/meetings/${task.meeting_id}`;

                return (
                  <div
                    key={task.id}
                    className="px-4 py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#202026] transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => void handleToggle(task)}
                        aria-label={
                          task.is_completed ? "Reopen task" : "Complete task"
                        }
                        className={cn(
                          "mt-0.5 w-[18px] h-[18px] rounded border flex items-center justify-center shrink-0 transition-colors",
                          task.is_completed
                            ? "bg-[#7A5AF8] border-[#7A5AF8] text-white"
                            : "border-slate-300 dark:border-zinc-500 hover:border-[#7A5AF8]"
                        )}
                      >
                        {task.is_completed && (
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <p
                          className={cn(
                            "text-[13.5px] leading-snug",
                            task.is_completed
                              ? "line-through text-slate-400 dark:text-zinc-500"
                              : "text-slate-900 dark:text-zinc-100 font-medium"
                          )}
                        >
                          {task.description}
                        </p>

                        <div className="flex items-center flex-wrap gap-2 text-[11.5px]">
                          {task.assignee_name && (
                            <span className="text-slate-600 dark:text-zinc-300 font-medium">
                              {task.assignee_name}
                            </span>
                          )}
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded border capitalize font-medium",
                              PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.medium
                            )}
                          >
                            {task.priority}
                          </span>
                          {task.due_date && (
                            <span className="text-slate-500 dark:text-zinc-400">
                              Due {task.due_date}
                            </span>
                          )}
                          {task.source_timestamp_seconds !== null && (
                            <Link
                              href={targetUrl}
                              className="inline-flex items-center gap-1 text-[#7A5AF8] hover:underline tabular-nums"
                            >
                              <Clock className="w-3 h-3" />
                              {formatTimestamp(task.source_timestamp_seconds)}
                            </Link>
                          )}
                          <Link
                            href={targetUrl}
                            className="inline-flex items-center gap-0.5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                          >
                            <span>{task.meeting_title}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDelete(task)}
                      aria-label="Delete task"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
