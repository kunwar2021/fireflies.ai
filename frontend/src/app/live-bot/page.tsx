"use client";

import { useState, type FormEvent } from "react";
import { Bot, CalendarCheck2, Link2, Mic, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export default function LiveBotPage() {
  const toast = useToast();
  const [meetingUrl, setMeetingUrl] = useState("");
  const [botName, setBotName] = useState("Fred Notetaker");

  const handleRequestAccess = (e: FormEvent) => {
    e.preventDefault();
    toast.info(
      "Live Meeting Bot is coming soon! For now, upload or paste your transcript via + New Meeting."
    );
  };

  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#7A5AF8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-[20px] font-semibold text-slate-900 dark:text-slate-100">
                    Add Fred to Live Call
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] text-[11px] font-semibold whitespace-nowrap">
                    Coming Soon
                  </span>
                </div>
                <p className="text-[13.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Send your AI notetaker bot to live Zoom, Google Meet, and Microsoft Teams calls.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleRequestAccess} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="live-meeting-url"
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Meeting Link (Zoom, Meet, or Teams)
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="live-meeting-url"
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#100730] text-[13.5px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bot-display-name"
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Notetaker Display Name
              </label>
              <input
                id="bot-display-name"
                type="text"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#100730] text-[13.5px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#7A5AF8]"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
              <span className="text-[12px] text-slate-400 dark:text-slate-500">
                Real-time WebRTC bot joining is scheduled for the next release.
              </span>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] text-white text-[13px] font-medium transition-colors"
              >
                Join Early Access Waitlist
              </button>
            </div>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-4 space-y-1.5">
            <Mic className="w-[18px] h-[18px] text-[#7A5AF8]" />
            <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
              Live Diarization
            </h3>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
              Real-time speaker attribution across 30+ languages.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-4 space-y-1.5">
            <CalendarCheck2 className="w-[18px] h-[18px] text-[#7A5AF8]" />
            <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
              Calendar Auto-Join
            </h3>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
              Configure rules to join internal or external calls automatically.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-[#2E2356] bg-white dark:bg-[#1A1138] p-4 space-y-1.5">
            <ShieldCheck className="w-[18px] h-[18px] text-[#7A5AF8]" />
            <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
              Consent Controls
            </h3>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
              Automated lobby announcements and one-click pause recording.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
