"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  AudioWaveform,
  Bot,
  CloudUpload,
  FolderKanban,
  Hash,
  Home,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  Settings,
  Sparkles,
  Sun,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useSettings } from "@/hooks/useSettings";
import { cn, getInitials } from "@/lib/format";
import { useWorkspace } from "./WorkspaceContext";

interface NavItem {
  label: string;
  href?: string;
  action?: "askfred";
  icon: typeof Home;
  badge?: string;
  match?: (pathname: string, channelParam: string | null) => boolean;
}

const PRIMARY_ITEMS: NavItem[] = [
  {
    label: "Home",
    href: "/",
    icon: Home,
    match: (pathname) => pathname === "/",
  },
  {
    label: "Meetings",
    href: "/meetings",
    icon: Video,
    match: (pathname, channel) =>
      pathname.startsWith("/meetings") && !channel,
  },
  {
    label: "AskFred",
    action: "askfred",
    icon: Sparkles,
  },
  {
    label: "Topic Trackers",
    href: "/topics",
    icon: Hash,
    match: (pathname) => pathname.startsWith("/topics"),
  },
  {
    label: "Integrations",
    href: "/integrations",
    icon: Puzzle,
    badge: "Coming Soon",
    match: (pathname) => pathname.startsWith("/integrations"),
  },
  {
    label: "Live Bot",
    href: "/live-bot",
    icon: Bot,
    badge: "Coming Soon",
    match: (pathname) => pathname.startsWith("/live-bot"),
  },
];

const CHANNEL_ITEMS: NavItem[] = [
  {
    label: "My Meetings",
    href: "/meetings?channel=My+Meetings",
    icon: UserCheck,
    match: (pathname, channel) =>
      pathname === "/meetings" && channel === "My Meetings",
  },
  {
    label: "All Meetings",
    href: "/meetings",
    icon: FolderKanban,
    match: (pathname, channel) =>
      pathname === "/meetings" && (!channel || channel === "All Meetings"),
  },
  {
    label: "Uploads",
    href: "/meetings?channel=Uploads",
    icon: CloudUpload,
    match: (pathname, channel) =>
      pathname === "/meetings" && channel === "Uploads",
  },
];

function SidebarNavContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const channelParam = searchParams.get("channel");
  const { openSearch } = useWorkspace();

  return (
    <>
      <nav aria-label="Primary Navigation" className="flex flex-col gap-1">
        {PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match ? item.match(pathname, channelParam) : false;
          const itemClasses = cn(
            "flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 w-full text-left",
            active
              ? "bg-[#7A5AF8] text-white font-semibold shadow-sm"
              : "text-[#C9C2E6] hover:bg-[#24184E] hover:text-white",
            collapsed && "justify-center px-2"
          );

          if (item.action === "askfred") {
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onNavigate?.();
                  openSearch("");
                }}
                title={collapsed ? item.label : undefined}
                className={itemClasses}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[17px] h-[17px] shrink-0 text-[#BDB4FE]" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && (
                  <kbd className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#24184E] text-[#BDB4FE] border border-[#3B2C6E]">
                    ⌘K
                  </kbd>
                )}
              </button>
            );
          }

          return (
            <Link
              key={item.href || item.label}
              href={item.href || "/"}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={itemClasses}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={cn(
                    "w-[17px] h-[17px] shrink-0",
                    active ? "text-white" : "text-[#9E93C7]"
                  )}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && item.badge && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap shrink-0",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[#24184E] text-[#BDB4FE]"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col gap-1 pt-3 border-t border-[#2A1D56]">
        {!collapsed && (
          <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#8C80BA]">
            Channels
          </div>
        )}
        {CHANNEL_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match ? item.match(pathname, channelParam) : false;
          return (
            <Link
              key={item.label}
              href={item.href || "/meetings"}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150",
                active
                  ? "bg-[#2A1C59] text-white font-semibold border border-[#4A388A]"
                  : "text-[#C9C2E6] hover:bg-[#24184E] hover:text-white",
                collapsed && "justify-center px-2"
              )}
            >
              <Icon
                className={cn(
                  "w-[17px] h-[17px] shrink-0",
                  active ? "text-[#BDB4FE]" : "text-[#9E93C7]"
                )}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </div>
    </>
  );
}

function SidebarInner({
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
    <div className="flex flex-col justify-between h-full px-3 py-4 select-none">
      <div className="flex flex-col gap-5">
        <div
          className={cn(
            "flex items-center justify-between px-1.5",
            collapsed && "justify-center px-0"
          )}
        >
          <Link
            href="/"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B6DFF] to-[#6938EF] flex items-center justify-center text-white shrink-0 shadow-sm">
              <AudioWaveform className="w-4.5 h-4.5" />
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-[15px] font-semibold text-white leading-tight truncate">
                  fireflies.ai
                </span>
                <span className="text-[11px] font-medium text-[#9E93C7] truncate">
                  Team Workspace
                </span>
              </div>
            )}
          </Link>
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-[#B5ABD9] hover:bg-[#24184E] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={toggleSidebar}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="p-1.5 rounded-lg text-[#9E93C7] hover:text-white hover:bg-[#24184E] transition-colors"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {!isMobile && collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="mx-auto p-1.5 rounded-lg text-[#9E93C7] hover:text-white hover:bg-[#24184E] transition-colors"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        <Suspense fallback={null}>
          <SidebarNavContent
            collapsed={collapsed}
            onNavigate={onCloseMobile}
          />
        </Suspense>
      </div>

      <div className="flex flex-col gap-1 pt-3 border-t border-[#2A1D56]">
        <Link
          href="/settings"
          onClick={onCloseMobile}
          title={collapsed ? "Settings" : undefined}
          className={cn(
            "flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors",
            pathname.startsWith("/settings")
              ? "bg-[#7A5AF8] text-white font-semibold"
              : "text-[#C9C2E6] hover:bg-[#24184E] hover:text-white",
            collapsed && "justify-center px-2"
          )}
        >
          <Settings className="w-[17px] h-[17px] shrink-0" />
          {!collapsed && <span>Settings</span>}
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          title={collapsed ? "Toggle color theme" : undefined}
          className={cn(
            "flex items-center justify-between w-full px-3 py-2 rounded-lg text-[13px] font-medium text-[#C9C2E6] hover:bg-[#24184E] hover:text-white transition-colors",
            collapsed && "justify-center px-2"
          )}
        >
          <span className="flex items-center gap-3">
            {theme === "dark" ? (
              <Sun className="w-[17px] h-[17px] shrink-0 text-amber-300" />
            ) : (
              <Moon className="w-[17px] h-[17px] shrink-0 text-[#BDB4FE]" />
            )}
            {!collapsed && (
              <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
            )}
          </span>
          {!collapsed && (
            <span
              className={cn(
                "w-8 h-4 rounded-full relative transition-colors",
                theme === "dark" ? "bg-[#7A5AF8]" : "bg-[#2E215C]"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform",
                  theme === "dark" && "translate-x-4"
                )}
              />
            </span>
          )}
        </button>

        <div
          className={cn(
            "mt-2 flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#1D1145] border border-[#2F2160]",
            collapsed && "justify-center px-1.5"
          )}
        >
          <div className="w-8 h-8 rounded-full bg-[#7A5AF8] text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
            {getInitials(settings.displayName)}
          </div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-medium text-white truncate">
                {settings.displayName}
              </span>
              <span className="text-[11px] text-[#9E93C7] truncate">
                {settings.email}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { isSidebarCollapsed, isMobileSidebarOpen, setMobileSidebarOpen } =
    useWorkspace();

  return (
    <>
      <aside
        className={cn(
          "hidden md:flex flex-col h-full shrink-0 bg-[#140A33] border-r border-[#271C4E] transition-all duration-200",
          isSidebarCollapsed ? "w-[68px]" : "w-60"
        )}
      >
        <SidebarInner collapsed={isSidebarCollapsed} />
      </aside>

      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-[#0B0520]/65 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full bg-[#140A33] border-r border-[#271C4E]">
            <SidebarInner
              collapsed={false}
              isMobile
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </aside>
        </div>
      )}
    </>
  );
}
