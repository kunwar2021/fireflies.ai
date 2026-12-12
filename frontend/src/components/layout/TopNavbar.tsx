"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Menu, Plus, Search, Sparkles } from "lucide-react";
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
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const popoverRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notifOpen]);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  return (
    <header className="h-15 shrink-0 w-full bg-white dark:bg-[#1A1138] border-b border-slate-200 dark:border-[#2E2356] px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          aria-label="Open navigation menu"
          className="md:hidden w-9 h-9 rounded-xl border border-slate-200 dark:border-[#342862] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#24184E]"
        >
          <Menu className="w-4.5 h-4.5" />
        </button>

        <button
          type="button"
          onClick={() => openSearch()}
          className="relative w-full max-w-md h-9 pl-9 pr-14 bg-[#F7F8FC] dark:bg-[#100730] border border-slate-200 dark:border-[#342862] hover:border-[#7A5AF8]/60 rounded-xl text-[13px] text-slate-500 dark:text-[#B5ABD9] flex items-center text-left transition-all"
        >
          <Search className="w-4 h-4 text-slate-400 dark:text-[#8C80BA] absolute left-3 top-1/2 -translate-y-1/2" />
          <span className="truncate">
            Search meetings, speakers, or transcripts...
          </span>
          <kbd className="hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:text-[#BDB4FE] bg-white dark:bg-[#24184E] border border-slate-200 dark:border-[#3B2C6E] rounded-md">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={openCreate}
          className="h-9 px-3.5 sm:px-4 bg-[#7A5AF8] hover:bg-[#6938EF] text-white text-[13px] font-medium rounded-xl flex items-center gap-1.5 transition-all active:scale-[0.98] shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Capture / Upload</span>
        </button>

        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#100730] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#7A5AF8]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A1138] shadow-xl z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2E2356] flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                  <Sparkles className="w-3.5 h-3.5 text-[#7A5AF8]" />
                  <span>Notifications</span>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-[11px] font-medium text-[#7A5AF8] hover:underline inline-flex items-center gap-1"
                  >
                    <CheckCheck className="w-3 h-3" />
                    Mark read
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex items-start gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        item.unread
                          ? "bg-[#7A5AF8]"
                          : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] text-slate-800 dark:text-slate-200 leading-snug">
                        {item.title}
                      </p>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        {item.time}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
