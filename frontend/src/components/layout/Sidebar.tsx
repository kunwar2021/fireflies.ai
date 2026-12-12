"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  Bot,
  Calendar,
  CloudUpload,
  FolderKanban,
  Hash,
  Home,
  ListChecks,
  Mail,
  MessageSquarePlus,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Puzzle,
  Settings,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useSettings } from "@/hooks/useSettings";
import { cn, getInitials } from "@/lib/format";
import { useWorkspace } from "./WorkspaceContext";

interface RailIconItem {
  label: string;
  href: string;
  icon: typeof Home;
  match: (pathname: string) => boolean;
}

const RAIL_TOP_ITEMS: RailIconItem[] = [
  {
    label: "Home",
    href: "/",
    icon: Home,
    match: (p) => p === "/",
  },
  {
    label: "Meetings",
    href: "/meetings",
    icon: Video,
    match: (p) => p.startsWith("/meetings"),
  },
  {
    label: "Topic Trackers",
    href: "/topics",
    icon: Hash,
    match: (p) => p.startsWith("/topics"),
  },
  {
    label: "Live Bot",
    href: "/live-bot",
    icon: Bot,
    match: (p) => p.startsWith("/live-bot"),
  },
  {
    label: "Integrations",
    href: "/integrations",
    icon: Puzzle,
    match: (p) => p.startsWith("/integrations"),
  },
];

function SecondaryPanel({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const channelParam = searchParams.get("channel");
  const { openSearch, openCreate, toggleSidebar } = useWorkspace();

  const assistantLinks = [
    {
      label: "Meetings Notebook",
      href: "/meetings",
      icon: Video,
      active: pathname.startsWith("/meetings") && !channelParam,
    },
    {
      label: "Task Manager",
      href: "/meetings?sort=recent",
      icon: ListChecks,
      active: false,
    },
    {
      label: "Topic Trackers",
      href: "/topics",
      icon: Hash,
      active: pathname.startsWith("/topics"),
    },
    {
      label: "Daily Brief",
      href: "/integrations",
      icon: Newspaper,
      badge: "Soon",
      active: false,
    },
    {
      label: "Meeting Prep",
      href: "/integrations",
      icon: Calendar,
      badge: "Soon",
      active: false,
    },
    {
      label: "Email Assistant",
      href: "/integrations",
      icon: Mail,
      badge: "Soon",
      active: false,
    },
    {
      label: "Fred Bots",
      href: "/live-bot",
      icon: Bot,
      badge: "Soon",
      active: pathname.startsWith("/live-bot"),
    },
  ];

  const channelLinks = [
    {
      label: "My Meetings",
      href: "/meetings?channel=My+Meetings",
      icon: UserCheck,
      active: pathname === "/meetings" && channelParam === "My Meetings",
    },
    {
      label: "All Meetings",
      href: "/meetings",
      icon: FolderKanban,
      active:
        pathname === "/meetings" &&
        (!channelParam || channelParam === "All Meetings"),
    },
    {
      label: "Uploads",
      href: "/meetings?channel=Uploads",
      icon: CloudUpload,
      active: pathname === "/meetings" && channelParam === "Uploads",
    },
  ];

  return (
    <div className="flex flex-col justify-between h-full w-[206px] px-2.5 py-3 bg-white dark:bg-[#141416] border-r border-slate-200 dark:border-[#242429] select-none">
      <div className="flex flex-col gap-3 min-h-0 overflow-y-auto">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              openSearch("");
            }}
            className="flex-1 h-9 px-3 rounded-lg bg-slate-100 dark:bg-[#1E1E22] hover:bg-slate-200/80 dark:hover:bg-[#27272D] border border-slate-200 dark:border-[#2E2E35] text-[13px] font-medium text-slate-800 dark:text-zinc-100 flex items-center gap-2 transition-colors"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>New Chat</span>
          </button>
          <button
            type="button"
            onClick={toggleSidebar}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden md:flex w-8 h-9 rounded-lg items-center justify-center text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-[#1E1E22] transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Workspace tools" className="flex flex-col gap-0.5">
          {assistantLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors",
                  item.active
                    ? "bg-[#7A5AF8]/12 dark:bg-[#7A5AF8]/20 text-[#6938EF] dark:text-white"
                    : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#1E1E22] hover:text-slate-900 dark:hover:text-zinc-100"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#232329] text-slate-400 dark:text-zinc-500 shrink-0">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="pt-2.5 border-t border-slate-200 dark:border-[#242429] flex flex-col gap-0.5">
          <div className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Channels
          </div>
          {channelLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors",
                  item.active
                    ? "bg-[#7A5AF8]/12 dark:bg-[#7A5AF8]/20 text-[#6938EF] dark:text-white"
                    : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#1E1E22] hover:text-slate-900 dark:hover:text-zinc-100"
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-[#242429] flex flex-col gap-1">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            openCreate();
          }}
          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#1E1E22] transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#7A5AF8]" />
          <span>Upload transcript</span>
        </button>
        <Link
          href="/integrations"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#1E1E22] hover:text-slate-900 dark:hover:text-zinc-100 transition-colors"
        >
          <Plug className="w-3.5 h-3.5" />
          <span>Connectors</span>
        </Link>
      </div>
    </div>
  );
}

function IconRail({
  collapsed,
  isMobile,
  onCloseMobile,
}: {
  collapsed: boolean;
  isMobile?: boolean;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { settings } = useSettings();
  const { toggleSidebar } = useWorkspace();

  return (
    <div className="flex flex-col justify-between items-center w-[52px] h-full py-3 bg-slate-50 dark:bg-[#111113] border-r border-slate-200 dark:border-[#242429] shrink-0 select-none">
      <div className="flex flex-col items-center gap-2">
        <Link
          href="/"
          onClick={onCloseMobile}
          title={`${settings.displayName} — Fireflies.ai`}
          className="w-8 h-8 rounded-lg bg-[#0EA5E9] text-white text-[13px] font-semibold flex items-center justify-center shadow-sm mb-2"
        >
          {getInitials(settings.displayName).slice(0, 1)}
        </Link>

        {RAIL_TOP_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={item.label}
              aria-label={item.label}
              className={cn(
                "w-9 h-9 rounded-lg flex items-center justify-center transition-colors",
                active
                  ? "bg-slate-200/80 dark:bg-[#24242A] text-slate-900 dark:text-white"
                  : "text-slate-500 dark:text-zinc-500 hover:bg-slate-200/50 dark:hover:bg-[#1C1C21] hover:text-slate-800 dark:hover:text-zinc-200"
              )}
            >
              <Icon className="w-[18px] h-[18px]" />
            </Link>
          );
        })}

        {!isMobile && collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            title="Expand panel"
            aria-label="Expand panel"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-zinc-500 hover:bg-slate-200/50 dark:hover:bg-[#1C1C21] hover:text-slate-800 dark:hover:text-zinc-200 transition-colors"
          >
            <PanelLeftOpen className="w-[18px] h-[18px]" />
          </button>
        )}
      </div>

      <div className="flex flex-col items-center gap-2">
        <Link
          href="/integrations"
          onClick={onCloseMobile}
          title="Team Sharing (Coming Soon)"
          aria-label="Team Sharing"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-zinc-500 hover:bg-slate-200/50 dark:hover:bg-[#1C1C21] hover:text-slate-800 dark:hover:text-zinc-200 transition-colors"
        >
          <Users className="w-[18px] h-[18px]" />
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label="Toggle color theme"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-zinc-500 hover:bg-slate-200/50 dark:hover:bg-[#1C1C21] hover:text-slate-800 dark:hover:text-zinc-200 transition-colors"
        >
          {theme === "dark" ? (
            <Sun className="w-[18px] h-[18px] text-amber-400" />
          ) : (
            <Moon className="w-[18px] h-[18px]" />
          )}
        </button>

        <Link
          href="/settings"
          onClick={onCloseMobile}
          title="Settings"
          aria-label="Settings"
          className={cn(
            "w-9 h-9 rounded-lg flex items-center justify-center transition-colors",
            pathname.startsWith("/settings")
              ? "bg-slate-200/80 dark:bg-[#24242A] text-slate-900 dark:text-white"
              : "text-slate-500 dark:text-zinc-500 hover:bg-slate-200/50 dark:hover:bg-[#1C1C21] hover:text-slate-800 dark:hover:text-zinc-200"
          )}
        >
          <Settings className="w-[18px] h-[18px]" />
        </Link>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-slate-200/50 dark:hover:bg-[#1C1C21]"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        )}
      </div>
    </div>
  );
}

export function Sidebar() {
  const { isSidebarCollapsed, isMobileSidebarOpen, setMobileSidebarOpen } =
    useWorkspace();

  return (
    <>
      <aside className="hidden md:flex h-full shrink-0">
        <IconRail collapsed={isSidebarCollapsed} />
        {!isSidebarCollapsed && (
          <Suspense fallback={null}>
            <SecondaryPanel />
          </Suspense>
        )}
      </aside>

      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 flex h-full">
            <IconRail
              collapsed={false}
              isMobile
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
            <Suspense fallback={null}>
              <SecondaryPanel
                onNavigate={() => setMobileSidebarOpen(false)}
              />
            </Suspense>
          </aside>
        </div>
      )}
    </>
  );
}
