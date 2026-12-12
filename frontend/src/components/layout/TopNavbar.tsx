"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Bot,
  CheckCheck,
  ChevronDown,
  Menu,
  Search,
  Sparkles,
  Upload,
  Video,
} from "lucide-react";
import { useWorkspace } from "./WorkspaceContext";

interface NotificationItem {
  id: string;
  title: string;
  time: string;
  unread: boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n1",
    title: "AskFred indexed your recent meeting transcripts",
    time: "Just now",
    unread: true,
  },
  {
    id: "n2",
    title: "Action items extracted from Q4 Product Roadmap Sync",
    time: "18m ago",
    unread: true,
  },
  {
    id: "n3",
    title: "Markdown & JSON exports are ready in Meeting Notepad",
    time: "2h ago",
    unread: false,
  },
];

export function TopNavbar() {
  const { openSearch, openCreate, setMobileSidebarOpen } = useWorkspace();
  const [notifOpen, setNotifOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const notifRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    if (!notifOpen && !captureOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (captureRef.current && !captureRef.current.contains(target)) {
        setCaptureOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notifOpen, captureOpen]);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  return (
    <header className="h-14 shrink-0 w-full bg-white dark:bg-[#111113] border-b border-slate-200 dark:border-[#242429] px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          aria-label="Open navigation menu"
          className="md:hidden w-9 h-9 rounded-lg border border-slate-200 dark:border-[#2E2E35] flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#1E1E22]"
        >
          <Menu className="w-[18px] h-[18px]" />
        </button>

        <button
          type="button"
          onClick={() => openSearch()}
          className="relative w-full max-w-md h-9 pl-9 pr-14 bg-slate-50 dark:bg-[#18181B] border border-slate-200 dark:border-[#2A2A32] hover:border-[#7A5AF8]/60 rounded-lg text-[12.5px] text-slate-500 dark:text-zinc-400 flex items-center text-left transition-all"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <span className="truncate">
            Search meetings, speakers, or transcripts...
          </span>
          <kbd className="hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-zinc-400 bg-white dark:bg-[#232329] border border-slate-200 dark:border-[#34343D] rounded">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          href="/meetings"
          className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#2A2A32] bg-slate-50 dark:bg-[#18181B] text-[12px] font-medium text-slate-700 dark:text-zinc-300 hover:border-[#7A5AF8]/50 transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Workspace Ready</span>
        </Link>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative w-9 h-9 rounded-lg border border-slate-200 dark:border-[#2A2A32] bg-white dark:bg-[#18181B] hover:bg-slate-50 dark:hover:bg-[#222228] flex items-center justify-center text-slate-600 dark:text-zinc-300 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#2E2E35] rounded-xl shadow-xl z-40 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#242429] flex items-center justify-between">
                <span className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                  Notifications
                </span>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-[12px] font-medium text-[#7A5AF8] hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark read
                  </button>
                ) : (
                  <span className="text-[11.5px] text-emerald-500 font-medium">
                    All caught up
                  </span>
                )}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#242429] max-h-72 overflow-y-auto">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex items-start gap-2.5 hover:bg-slate-50 dark:hover:bg-[#1E1E24] transition-colors"
                  >
                    <div className="w-6 h-6 rounded-md bg-[#7A5AF8]/15 text-[#7A5AF8] flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] text-slate-800 dark:text-zinc-200 leading-snug">
                        {item.title}
                      </p>
                      <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {item.time}
                      </span>
                    </div>
                    {item.unread && (
                      <span className="w-2 h-2 rounded-full bg-[#7A5AF8] mt-1.5 shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={captureRef}>
          <button
            type="button"
            onClick={() => setCaptureOpen((prev) => !prev)}
            aria-expanded={captureOpen}
            aria-haspopup="menu"
            className="h-9 px-3 bg-[#6D5EF9] hover:bg-[#5E4DF2] text-white text-[12.5px] font-medium rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Capture</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-80" />
          </button>

          {captureOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#18181B] border border-slate-200 dark:border-[#2E2E35] rounded-xl shadow-xl z-40 py-1.5"
            >
              <div className="px-3.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Capture or Import Meeting
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setCaptureOpen(false);
                  openCreate();
                }}
                className="w-full px-3.5 py-2 text-left text-[12.5px] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-[#222228] flex items-center gap-2.5"
              >
                <Upload className="w-3.5 h-3.5 text-[#7A5AF8] shrink-0" />
                <div>
                  <div className="font-medium">Upload / Paste Transcript</div>
                  <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                    .txt, .vtt, .srt, .json or manual form
                  </div>
                </div>
              </button>
              <Link
                href="/live-bot"
                role="menuitem"
                onClick={() => setCaptureOpen(false)}
                className="w-full px-3.5 py-2 text-left text-[12.5px] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-[#222228] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Bot className="w-3.5 h-3.5 text-[#7A5AF8] shrink-0" />
                  <span>Add Fred to Live Call</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#26262E] text-slate-400 shrink-0">
                  Coming Soon
                </span>
              </Link>
              <Link
                href="/integrations"
                role="menuitem"
                onClick={() => setCaptureOpen(false)}
                className="w-full px-3.5 py-2 text-left text-[12.5px] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-[#222228] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#7A5AF8] shrink-0" />
                  <span>Live Speech-to-Text</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#26262E] text-slate-400 shrink-0">
                  Coming Soon
                </span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
