"use client";

import Link from "next/link";
import { Calendar, CalendarPlus, Clock, Newspaper, Sparkles } from "lucide-react";
import { ComingSoonCard } from "@/components/ui/ComingSoonCard";

export default function SchedulerPage() {
  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <div>
          <h1 className="text-[20px] font-semibold text-slate-900 dark:text-white">
            Scheduler, Daily Brief & Meeting Prep
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-zinc-400 mt-0.5">
            Calendar booking links, morning meeting briefs, and pre-call context cards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ComingSoonCard
            title="Fireflies Scheduler"
            description="Share instant booking links with Fred auto-join enabled for every scheduled call."
            icon={<CalendarPlus className="w-5 h-5" />}
          />
          <ComingSoonCard
            title="Daily Brief"
            description="Morning digest summarizing yesterday's action items and today's calendar calls."
            icon={<Newspaper className="w-5 h-5" />}
          />
          <ComingSoonCard
            title="Meeting Prep"
            description="Auto-generated briefing cards before each call pulling context from past meetings."
            icon={<Sparkles className="w-5 h-5" />}
          />
        </div>

        <section className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#27272E] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#7A5AF8]/15 text-[#7A5AF8] flex items-center justify-center shrink-0">
              <Calendar className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h2 className="text-[14px] font-semibold text-slate-900 dark:text-white">
                Review past meetings & action items now
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Upload transcripts or inspect seeded meeting notes and tasks while calendar sync is in preview.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/tasks"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-[#2E2E35] text-[12.5px] font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-[#222229] inline-flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5" />
              Task Manager
            </Link>
            <Link
              href="/meetings"
              className="h-9 px-3.5 rounded-lg bg-[#6D5EF9] hover:bg-[#5E4DF2] text-white text-[12.5px] font-medium inline-flex items-center"
            >
              Open Notebook
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
