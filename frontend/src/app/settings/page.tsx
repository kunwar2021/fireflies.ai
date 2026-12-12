"use client";

import { useState, type FormEvent } from "react";
import { AudioLines, Moon, Share2, Sun, User } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useSettings } from "@/hooks/useSettings";
import { cn } from "@/lib/format";
import type { PlaybackSpeed } from "@/lib/types";
import { useToast } from "@/components/ui/ToastProvider";

const SPEEDS: PlaybackSpeed[] = [1, 1.25, 1.5, 2];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings } = useSettings();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(settings.displayName);
  const [email, setEmail] = useState(settings.email);

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    updateSettings({
      displayName: displayName.trim() || "Elena Lin",
      email: email.trim() || "elena@acme.io",
    });
    toast.success("Workspace profile updated");
  };

  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold text-slate-900 dark:text-slate-100">
            Workspace Settings
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400 mt-0.5">
            Manage your profile, theme, playback defaults, and upcoming collaboration features.
          </p>
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            <User className="w-4 h-4 text-[#7A5AF8]" />
            <span>Profile</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-name"
                className="text-[13px] font-medium text-slate-700 dark:text-slate-300"
              >
                Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#100730] text-[13.5px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#7A5AF8]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-email"
                className="text-[13px] font-medium text-slate-700 dark:text-slate-300"
              >
                Email Address
              </label>
              <input
                id="settings-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#100730] text-[13.5px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#7A5AF8]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] text-white text-[13px] font-medium transition-colors"
            >
              Save Profile
            </button>
          </div>
        </form>

        <section className="rounded-2xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-6 space-y-4">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Appearance &amp; Playback
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={cn(
                "p-4 rounded-xl border text-left flex items-center gap-3 transition-all",
                theme === "light"
                  ? "border-[#7A5AF8] bg-[#EDE9FE]/50 text-slate-900"
                  : "border-slate-200 dark:border-slate-700 hover:border-slate-300"
              )}
            >
              <Sun className="w-5 h-5 text-amber-500" />
              <div>
                <div className="text-[13.5px] font-semibold">Light Mode</div>
                <div className="text-[12px] text-slate-500 dark:text-slate-400">
                  Crisp daylight workspace
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={cn(
                "p-4 rounded-xl border text-left flex items-center gap-3 transition-all",
                theme === "dark"
                  ? "border-[#7A5AF8] bg-[#7A5AF8]/20 text-white"
                  : "border-slate-200 dark:border-slate-700 hover:border-slate-300"
              )}
            >
              <Moon className="w-5 h-5 text-[#C4B5FD]" />
              <div>
                <div className="text-[13.5px] font-semibold">Dark Mode</div>
                <div className="text-[12px] text-slate-500 dark:text-slate-400">
                  Low-glare focus mode
                </div>
              </div>
            </button>
          </div>

          <div className="pt-2 space-y-2">
            <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
              Default Audio Playback Speed
            </span>
            <div className="flex flex-wrap gap-2">
              {SPEEDS.map((spd) => {
                const active = settings.defaultPlaybackSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      updateSettings({ defaultPlaybackSpeed: spd });
                      toast.success(`Default speed set to ${spd}x`);
                    }}
                    className={cn(
                      "h-8 px-3.5 rounded-full border text-[12.5px] font-medium tabular-nums transition-colors",
                      active
                        ? "border-[#7A5AF8] bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE]"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    )}
                  >
                    {spd}x
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-6 space-y-3">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Upcoming Workspace Features
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Share2 className="w-[18px] h-[18px] text-[#7A5AF8]" />
                <div>
                  <div className="text-[13.5px] font-medium text-slate-900 dark:text-slate-100">
                    Team Sharing &amp; Permissions
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-slate-400">
                    Share private channels, clips, and workspace folders with teammates.
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Coming Soon
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <AudioLines className="w-[18px] h-[18px] text-[#7A5AF8]" />
                <div>
                  <div className="text-[13.5px] font-medium text-slate-900 dark:text-slate-100">
                    Real-Time Speech-to-Text
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-slate-400">
                    Live microphone and tab-audio transcription directly in the browser.
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Coming Soon
              </span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
