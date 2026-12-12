"use client";

import type { ReactNode } from "react";

interface ComingSoonCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  category?: string;
  onNotify?: () => void;
}

export function ComingSoonCard({
  icon,
  title,
  description,
  category,
  onNotify,
}: ComingSoonCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-5 flex flex-col justify-between gap-4 hover:border-[#7A5AF8]/40 transition-colors">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#7A5AF8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
            {icon}
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 whitespace-nowrap">
            Coming Soon
          </span>
        </div>
        <div>
          {category && (
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-0.5">
              {category}
            </div>
          )}
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            {description}
          </p>
        </div>
      </div>
      {onNotify && (
        <button
          type="button"
          onClick={onNotify}
          className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-[#EDE9FE] dark:hover:bg-[#7A5AF8]/20 hover:text-[#7A5AF8] dark:hover:text-[#C4B5FD] hover:border-[#7A5AF8]/30 text-[12px] font-medium text-slate-700 dark:text-slate-200 transition-colors w-fit"
        >
          Notify me when ready
        </button>
      )}
    </div>
  );
}
