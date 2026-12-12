"use client";

import {
  AudioLines,
  Building2,
  CalendarClock,
  Hash,
  Share2,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { ComingSoonCard } from "@/components/ui/ComingSoonCard";
import { useToast } from "@/components/ui/ToastProvider";

const INTEGRATIONS = [
  {
    title: "Zoom",
    category: "Video Conferencing",
    description:
      "Automatically join scheduled Zoom meetings, record crystal-clear audio, and publish AI summaries back to hosts.",
    icon: Video,
  },
  {
    title: "Google Meet",
    category: "Video Conferencing",
    description:
      "Sync with Google Calendar to dispatch Fred to Google Meet calls and attach transcripts directly to calendar events.",
    icon: CalendarClock,
  },
  {
    title: "Microsoft Teams",
    category: "Video Conferencing",
    description:
      "Capture Microsoft Teams standups and client reviews with automatic speaker diarization and Teams channel alerts.",
    icon: Users,
  },
  {
    title: "Slack",
    category: "Team Messaging",
    description:
      "Post concise AI recaps, key decisions, and assigned action items to designated Slack channels after every call.",
    icon: Hash,
  },
  {
    title: "HubSpot",
    category: "CRM Sync",
    description:
      "Log customer call notes, sentiment, and next steps directly onto matching HubSpot deals and contact timelines.",
    icon: Sparkles,
  },
  {
    title: "Salesforce",
    category: "CRM Sync",
    description:
      "Bi-directional sync for opportunity notes, MEDDPICC fields, and follow-up tasks on Salesforce accounts.",
    icon: Building2,
  },
];

export default function IntegrationsPage() {
  const toast = useToast();

  const notify = (name: string) => {
    toast.info(`We'll notify you when ${name} launches.`);
  };

  return (
    <main className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-[22px] font-semibold text-slate-900 dark:text-slate-100">
            Integrations &amp; Platform Capabilities
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400 mt-1">
            Connect your video platforms, CRMs, and real-time collaboration workflows.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-[14px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Upcoming Platform Modules
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ComingSoonCard
              icon={<AudioLines className="w-5 h-5" />}
              category="Live Audio Engine"
              title="Real-Time Speech-to-Text"
              description="Sub-second streaming Whisper & Deepgram transcription with live speaker identification and in-call bookmarking."
              onNotify={() => notify("Real-Time Speech-to-Text")}
            />
            <ComingSoonCard
              icon={<Share2 className="w-5 h-5" />}
              category="Workspace Collaboration"
              title="Team Sharing & Collaboration"
              description="Role-based workspace channels, external shareable recap links, @mentions in transcript comments, and team playlists."
              onNotify={() => notify("Team Sharing & Collaboration")}
            />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-[14px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Connected Apps
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {INTEGRATIONS.map((item) => {
              const Icon = item.icon;
              return (
                <ComingSoonCard
                  key={item.title}
                  icon={<Icon className="w-5 h-5" />}
                  category={item.category}
                  title={item.title}
                  description={item.description}
                  onNotify={() => notify(item.title)}
                />
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
