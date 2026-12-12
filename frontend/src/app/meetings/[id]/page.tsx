"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import {
  askFred,
  createActionItem,
  createSegmentAnnotation,
  deleteActionItem,
  deleteAnnotation,
  deleteMeeting,
  downloadMeetingExport,
  getMeeting,
  toggleSegmentHighlight,
  updateActionItem,
  updateMeeting,
} from "@/lib/api";
import { useAudioSync } from "@/hooks/useAudioSync";
import { useSettings } from "@/hooks/useSettings";
import { cn } from "@/lib/format";
import type {
  ActionItemCreate,
  ActionItemUpdate,
  AnnotationKind,
  ExportFormat,
  MeetingDetailOut,
  TranscriptSegmentOut,
} from "@/lib/types";
import { useToast } from "@/components/ui/ToastProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EditMeetingModal } from "@/components/meetings/EditMeetingModal";
import {
  MeetingSubHeader,
  type PanelVisibility,
} from "@/components/detail/MeetingSubHeader";
import { SummaryPanel } from "@/components/detail/SummaryPanel";
import { TranscriptPanel } from "@/components/detail/TranscriptPanel";
import { AskFredPanel } from "@/components/detail/AskFredPanel";
import { AudioPlayerBar } from "@/components/detail/AudioPlayerBar";

function MeetingDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { settings } = useSettings();

  const meetingId = params.id;
  const rawTimestamp = Number(searchParams.get("t") || 0);
  const initialTime = Number.isFinite(rawTimestamp) && rawTimestamp > 0 ? rawTimestamp : 0;

  const [meeting, setMeeting] = useState<MeetingDetailOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [panels, setPanels] = useState<PanelVisibility>({
    summary: true,
    transcript: true,
    askFred: true,
  });
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [askLoading, setAskLoading] = useState(false);
  const highlightPendingRef = useRef<Set<string>>(new Set());

  const loadMeeting = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMeeting(meetingId);
      setMeeting(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load meeting"
      );
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    void loadMeeting();
  }, [loadMeeting]);

  const audio = useAudioSync({
    durationSeconds: meeting?.duration_seconds ?? 60,
    segments: meeting?.transcript_segments ?? [],
    chapters: meeting?.chapters ?? [],
    initialTime,
    initialSpeed: settings.defaultPlaybackSpeed,
  });

  const handleTogglePanel = (key: keyof PanelVisibility) => {
    setPanels((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.summary && !next.transcript && !next.askFred) {
        return prev;
      }
      return next;
    });
  };

  const handleUpdateTitle = async (newTitle: string) => {
    if (!meeting) return;
    try {
      const updated = await updateMeeting(meeting.id, { title: newTitle });
      setMeeting(updated);
      toast.success("Meeting renamed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rename failed");
    }
  };

  const handleExport = async (format: ExportFormat) => {
    if (!meeting) return;
    try {
      await downloadMeetingExport(meeting.id, format, meeting.title);
      toast.success(`Exported as .${format.toUpperCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  };

  const handleDeleteMeeting = async () => {
    if (!meeting) return;
    setDeleting(true);
    try {
      await deleteMeeting(meeting.id);
      toast.success("Meeting deleted");
      router.push("/meetings");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
      setDeleting(false);
    }
  };

  const handleCreateActionItem = async (payload: ActionItemCreate) => {
    if (!meeting) return;
    try {
      const created = await createActionItem(meeting.id, payload);
      setMeeting((prev) =>
        prev
          ? {
              ...prev,
              action_items: [...prev.action_items, created],
              action_items_count: prev.action_items_count + 1,
              pending_action_items_count: prev.pending_action_items_count + 1,
            }
          : prev
      );
      toast.success("Action item added");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to add action item"
      );
    }
  };

  const handleUpdateActionItem = async (
    itemId: string,
    payload: ActionItemUpdate
  ) => {
    if (!meeting) return;
    try {
      const updated = await updateActionItem(itemId, payload);
      setMeeting((prev) => {
        if (!prev) return prev;
        const nextItems = prev.action_items.map((item) =>
          item.id === itemId ? updated : item
        );
        return {
          ...prev,
          action_items: nextItems,
          pending_action_items_count: nextItems.filter((i) => !i.is_completed)
            .length,
        };
      });
      if (typeof payload.is_completed === "boolean") {
        toast.success(
          payload.is_completed ? "Action item completed" : "Action item reopened"
        );
      } else {
        toast.success("Action item updated");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update action item"
      );
    }
  };

  const handleDeleteActionItem = async (itemId: string) => {
    if (!meeting) return;
    try {
      await deleteActionItem(itemId);
      setMeeting((prev) => {
        if (!prev) return prev;
        const nextItems = prev.action_items.filter((i) => i.id !== itemId);
        return {
          ...prev,
          action_items: nextItems,
          action_items_count: nextItems.length,
          pending_action_items_count: nextItems.filter((i) => !i.is_completed)
            .length,
        };
      });
      toast.success("Action item deleted");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete action item"
      );
    }
  };

  const handleToggleHighlight = async (segment: TranscriptSegmentOut) => {
    if (highlightPendingRef.current.has(segment.id)) return;
    highlightPendingRef.current.add(segment.id);
    try {
      const updated = await toggleSegmentHighlight(
        segment.id,
        !segment.is_highlighted
      );
      setMeeting((prev) =>
        prev
          ? {
              ...prev,
              transcript_segments: prev.transcript_segments.map((s) =>
                s.id === segment.id ? updated : s
              ),
            }
          : prev
      );
      toast.success(
        updated.is_highlighted ? "Line highlighted" : "Highlight removed"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update highlight"
      );
    } finally {
      highlightPendingRef.current.delete(segment.id);
    }
  };

  const handleAddAnnotation = async (
    segmentId: string,
    kind: AnnotationKind,
    content: string
  ) => {
    try {
      const created = await createSegmentAnnotation(segmentId, {
        kind,
        author_name: settings.displayName || "You",
        content,
      });
      setMeeting((prev) =>
        prev
          ? {
              ...prev,
              transcript_segments: prev.transcript_segments.map((seg) =>
                seg.id === segmentId
                  ? { ...seg, annotations: [...seg.annotations, created] }
                  : seg
              ),
            }
          : prev
      );
      toast.success(
        kind === "soundbite" ? "Soundbite clipped" : "Comment added"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save annotation"
      );
    }
  };

  const handleDeleteAnnotation = async (
    annotationId: string,
    segmentId: string
  ) => {
    try {
      await deleteAnnotation(annotationId);
      setMeeting((prev) =>
        prev
          ? {
              ...prev,
              transcript_segments: prev.transcript_segments.map((seg) =>
                seg.id === segmentId
                  ? {
                      ...seg,
                      annotations: seg.annotations.filter(
                        (a) => a.id !== annotationId
                      ),
                    }
                  : seg
              ),
            }
          : prev
      );
      toast.success("Annotation removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete annotation"
      );
    }
  };

  const handleAskFred = async (question: string) => {
    if (!meeting) return;
    const optimisticId = `temp-user-${Date.now()}`;
    setMeeting((prev) =>
      prev
        ? {
            ...prev,
            ask_fred_messages: [
              ...prev.ask_fred_messages,
              {
                id: optimisticId,
                meeting_id: meeting.id,
                role: "user",
                content: question,
                citations: [],
                created_at: new Date().toISOString(),
              },
            ],
          }
        : prev
    );
    setAskLoading(true);
    try {
      const reply = await askFred(meeting.id, question);
      setMeeting((prev) =>
        prev
          ? {
              ...prev,
              ask_fred_messages: [...prev.ask_fred_messages, reply],
            }
          : prev
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "AskFred failed to respond"
      );
    } finally {
      setAskLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center gap-2.5 text-[14px] text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#7A5AF8]" />
        <span>Loading meeting workspace...</span>
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-[16px] font-semibold text-slate-800 dark:text-slate-100">
          {error || "Meeting not found"}
        </p>
        <Link
          href="/meetings"
          className="h-9 px-4 rounded-xl bg-[#7A5AF8] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Meetings
        </Link>
      </div>
    );
  }

  const activeCount = [
    panels.summary,
    panels.transcript,
    panels.askFred,
  ].filter(Boolean).length;

  const summaryWidth =
    activeCount === 3
      ? "lg:flex-[34_1_0%]"
      : activeCount === 2
        ? "lg:flex-[42_1_0%]"
        : "lg:flex-1";
  const transcriptWidth =
    activeCount === 3
      ? "lg:flex-[41_1_0%]"
      : activeCount === 2
        ? "lg:flex-[58_1_0%]"
        : "lg:flex-1";
  const askWidth =
    activeCount === 3
      ? "lg:flex-[25_1_0%]"
      : activeCount === 2
        ? "lg:flex-[42_1_0%]"
        : "lg:flex-1";

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <MeetingSubHeader
        meeting={meeting}
        panels={panels}
        onTogglePanel={handleTogglePanel}
        onUpdateTitle={handleUpdateTitle}
        onOpenEdit={() => setEditOpen(true)}
        onExport={(fmt) => void handleExport(fmt)}
        onPrintPdf={() => window.print()}
        onDelete={() => setDeleteOpen(true)}
      />

      <main className="flex-1 flex flex-col lg:flex-row gap-4 p-4 min-h-0 overflow-y-auto lg:overflow-hidden">
        {panels.summary && (
          <div className={cn("min-h-[420px] min-w-0 lg:min-h-0 h-full", summaryWidth)}>
            <SummaryPanel
              meeting={meeting}
              activeChapterId={audio.activeChapterId}
              onSeek={(sec) => audio.seek(sec, true)}
              onCreateActionItem={handleCreateActionItem}
              onUpdateActionItem={handleUpdateActionItem}
              onDeleteActionItem={handleDeleteActionItem}
            />
          </div>
        )}

        {panels.transcript && (
          <div className={cn("min-h-[460px] min-w-0 lg:min-h-0 h-full", transcriptWidth)}>
            <TranscriptPanel
              segments={meeting.transcript_segments}
              participants={meeting.participants}
              activeSegmentId={audio.activeSegmentId}
              isPlaying={audio.isPlaying}
              onSeek={(sec) => audio.seek(sec, true)}
              onToggleHighlight={handleToggleHighlight}
              onAddAnnotation={handleAddAnnotation}
              onDeleteAnnotation={handleDeleteAnnotation}
            />
          </div>
        )}

        {panels.askFred && (
          <div className={cn("min-h-[420px] min-w-0 lg:min-h-0 h-full", askWidth)}>
            <AskFredPanel
              messages={meeting.ask_fred_messages}
              loading={askLoading}
              onAsk={handleAskFred}
              onSeek={(sec) => audio.seek(sec, true)}
            />
          </div>
        )}
      </main>

      <AudioPlayerBar audio={audio} chapters={meeting.chapters} />

      <EditMeetingModal
        open={editOpen}
        meeting={meeting}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => setMeeting(updated)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete meeting?"
        description={`"${meeting.title}" and all associated summaries, transcript highlights, and action items will be permanently removed.`}
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDeleteMeeting()}
      />
    </div>
  );
}

export default function MeetingDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-[13px] text-slate-500">
          Loading meeting notepad...
        </div>
      }
    >
      <MeetingDetailContent />
    </Suspense>
  );
}
