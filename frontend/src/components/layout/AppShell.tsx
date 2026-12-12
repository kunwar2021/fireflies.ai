"use client";

import type { ReactNode } from "react";
import { ThemeProvider } from "@/hooks/useTheme";
import { SettingsProvider } from "@/hooks/useSettings";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { WorkspaceProvider } from "./WorkspaceContext";
import { Sidebar } from "./Sidebar";
import { TopNavbar } from "./TopNavbar";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { CreateMeetingModal } from "@/components/meetings/CreateMeetingModal";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <SettingsProvider>
        <ToastProvider>
          <WorkspaceProvider>
            <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC] dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100">
              <Sidebar />
              <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
                <TopNavbar />
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                  {children}
                </div>
              </div>
            </div>
            <GlobalSearchModal />
            <CreateMeetingModal />
          </WorkspaceProvider>
        </ToastProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}
