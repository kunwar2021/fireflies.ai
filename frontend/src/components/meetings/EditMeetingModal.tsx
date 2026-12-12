"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { updateMeeting } from "@/lib/api";
import { cn } from "@/lib/format";
import type {
  MeetingDetailOut,
  MeetingListItemOut,
  ParticipantInput,
} from "@/lib/types";
import { useToast } from "@/components/ui/ToastProvider";

interface EditMeetingModalProps {
  open: boolean;
  meeting: MeetingListItemOut | MeetingDetailOut | null;
  onClose: () => void;
  onSaved: (updated: MeetingDetailOut) => void;
}

const CHANNEL_OPTIONS = ["My Meetings", "Uploads", "All Meetings"] as const;

export function EditMeetingModal({
  open,
  meeting,
  onClose,
  onSaved,
}: EditMeetingModalProps) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("My Meetings");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [participants, setParticipants] = useState<ParticipantInput[]>([]);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !meeting) return;
    setTitle(meeting.title);
    setChannel(meeting.channel || "My Meetings");
    setTags(meeting.tags.map((t) => t.name));
    setParticipants(
      meeting.participants.map((p) => ({
        name: p.name,
        email: p.email,
        role: p.role,
        avatar_color: p.avatar_color,
      }))
    );
    setTagInput("");
    setNewName("");
    setNewRole("");
    setError(null);
  }, [open, meeting]);

  if (!open || !meeting) return null;

  const addTag = (raw: string) => {
    const cleaned = raw.trim().replace(/,$/, "");
    if (!cleaned) return;
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput("");
  };

  const addParticipant = () => {
    const cleaned = newName.trim();
    if (!cleaned) return;
    if (
      !participants.some((p) => p.name.toLowerCase() === cleaned.toLowerCase())
    ) {
      setParticipants((prev) => [
        ...prev,
        { name: cleaned, role: newRole.trim() || null },
      ]);
    }
    setNewName("");
    setNewRole("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Meeting title is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateMeeting(meeting.id, {
        title: title.trim(),
        channel,
        tags,
        participants,
      });
      toast.success("Meeting details updated");
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update meeting"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-meeting-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-[#27272E] shrink-0">
          <h2
            id="edit-meeting-title"
            className="text-[16px] font-semibold text-slate-900 dark:text-slate-100"
          >
            Edit Meeting Details
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit modal"
            className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {error && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2 text-[13px] text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="edit-title"
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Title
              </label>
              <input
                id="edit-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-[13.5px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#7A5AF8]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
                Channel
              </span>
              <div className="flex flex-wrap gap-2">
                {CHANNEL_OPTIONS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannel(ch)}
                    className={cn(
                      "h-7 px-3 rounded-full border text-[12px] font-medium transition-colors",
                      channel === ch
                        ? "border-[#7A5AF8] bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE]"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-slate-600 dark:text-slate-300"
                    )}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-tag-input"
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Topic Tags
              </label>
              <div className="min-h-9 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] text-[12px] font-medium"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${tag}`}
                      onClick={() =>
                        setTags((prev) => prev.filter((item) => item !== tag))
                      }
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  id="edit-tag-input"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      e.stopPropagation();
                      addTag(tagInput);
                    }
                  }}
                  onBlur={() => addTag(tagInput)}
                  placeholder="Add tag..."
                  className="flex-1 min-w-[110px] bg-transparent text-[13px] text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
                Participants ({participants.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {participants.map((p) => (
                  <span
                    key={p.name}
                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12px] text-slate-700 dark:text-slate-200"
                  >
                    <span>{p.name}</span>
                    {p.role && (
                      <span className="text-slate-400 text-[11px]">
                        • {p.role}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${p.name}`}
                      onClick={() =>
                        setParticipants((prev) =>
                          prev.filter((item) => item.name !== p.name)
                        )
                      }
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      addParticipant();
                    }
                  }}
                  placeholder="Participant name"
                  className="flex-1 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-[12.5px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#7A5AF8]"
                />
                <input
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      addParticipant();
                    }
                  }}
                  placeholder="Role (optional)"
                  className="w-32 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-[12.5px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#7A5AF8]"
                />
                <button
                  type="button"
                  onClick={addParticipant}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#7A5AF8] text-slate-600 dark:text-slate-300 hover:text-[#7A5AF8] flex items-center gap-1 text-[12px] font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 dark:bg-[#111113] border-t border-slate-200 dark:border-[#27272E] flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] text-[13px] font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] disabled:opacity-60 text-white text-[13px] font-medium inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
