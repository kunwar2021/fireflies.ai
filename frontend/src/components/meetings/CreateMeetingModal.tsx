"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CloudUpload, FileCheck2, Loader2, Plus, X } from "lucide-react";
import { createMeeting, uploadMeeting } from "@/lib/api";
import { cn } from "@/lib/format";
import { useToast } from "@/components/ui/ToastProvider";
import { useWorkspace } from "@/components/layout/WorkspaceContext";

type ModalTab = "upload" | "paste" | "manual";

const CHANNEL_OPTIONS = ["My Meetings", "Uploads", "All Meetings"] as const;

export function CreateMeetingModal() {
  const router = useRouter();
  const toast = useToast();
  const { isCreateOpen, closeCreate, bumpRefresh } = useWorkspace();

  const [activeTab, setActiveTab] = useState<ModalTab>("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [manualSummary, setManualSummary] = useState("");
  const [manualTranscript, setManualTranscript] = useState("");
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState<string>("My Meetings");
  const [participants, setParticipants] = useState<string[]>([
    "Elena Lin",
    "Samir Patel",
  ]);
  const [participantInput, setParticipantInput] = useState("");
  const [tags, setTags] = useState<string[]>(["Product"]);
  const [tagInput, setTagInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isCreateOpen) return null;

  const resetForm = () => {
    setSelectedFile(null);
    setPasteText("");
    setManualSummary("");
    setManualTranscript("");
    setTitle("");
    setChannel("My Meetings");
    setParticipants(["Elena Lin", "Samir Patel"]);
    setParticipantInput("");
    setTags(["Product"]);
    setTagInput("");
    setError(null);
  };

  const handleClose = () => {
    if (submitting) return;
    closeCreate();
  };

  const addParticipant = (raw: string) => {
    const cleaned = raw.trim().replace(/,$/, "");
    if (!cleaned) return;
    if (!participants.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
      setParticipants((prev) => [...prev, cleaned]);
    }
    setParticipantInput("");
  };

  const addTag = (raw: string) => {
    const cleaned = raw.trim().replace(/,$/, "");
    if (!cleaned) return;
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput("");
  };

  const applySelectedFile = (file: File | null) => {
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const ext = file.name.includes(".")
      ? `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`
      : "";
    if (![".txt", ".vtt", ".srt", ".json"].includes(ext)) {
      setSelectedFile(null);
      setError("Unsupported file type. Upload a .txt, .vtt, .srt, or .json transcript.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSelectedFile(null);
      setError("Transcript file exceeds the 5 MB size limit.");
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(
        file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim()
      );
    }
    setError(null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    if (file) {
      applySelectedFile(file);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (activeTab === "upload" && !selectedFile) {
      setError("Please select or drop a transcript file (.txt, .vtt, .srt, .json).");
      return;
    }
    if (activeTab === "paste" && !pasteText.trim()) {
      setError("Please paste transcript text to process.");
      return;
    }
    if (activeTab === "manual" && !title.trim()) {
      setError("Please enter a meeting title.");
      return;
    }

    setSubmitting(true);
    try {
      let createdId = "";

      if (activeTab === "upload" || activeTab === "paste") {
        const formData = new FormData();
        if (activeTab === "upload" && selectedFile) {
          formData.append("file", selectedFile);
        } else {
          formData.append("transcript_text", pasteText.trim());
        }
        if (title.trim()) formData.append("title", title.trim());
        formData.append("channel", channel);
        if (tags.length > 0) formData.append("tags", tags.join(","));
        if (participants.length > 0) {
          formData.append("participants", participants.join(","));
        }

        const created = await uploadMeeting(formData);
        createdId = created.id;
      } else {
        const created = await createMeeting({
          title: title.trim(),
          channel,
          tags,
          participants: participants.map((name) => ({ name })),
          summary_overview: manualSummary.trim() || undefined,
          transcript_text: manualTranscript.trim() || undefined,
        });
        createdId = created.id;
      }

      toast.success("Meeting created and AI notes generated");
      resetForm();
      closeCreate();
      bumpRefresh();
      router.push(`/meetings/${createdId}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create meeting"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-meeting-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-[#27272E] shrink-0">
          <h2
            id="create-meeting-title"
            className="text-[17px] font-semibold text-slate-900 dark:text-slate-100"
          >
            Create New Meeting
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="px-6 pt-4 shrink-0">
            <div
              role="tablist"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-[#111113] rounded-xl border border-slate-200 dark:border-[#27272E]"
            >
              {(
                [
                  { id: "upload", label: "Upload File" },
                  { id: "paste", label: "Paste Transcript" },
                  { id: "manual", label: "Manual Form" },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setError(null);
                    }}
                    className={cn(
                      "h-8 rounded-lg text-[13px] transition-all",
                      active
                        ? "bg-white dark:bg-[#18181B] text-[#7A5AF8] dark:text-[#C4B5FD] font-semibold shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {error && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-[13px] text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {activeTab === "upload" && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "border-2 border-dashed rounded-xl p-6 cursor-pointer flex flex-col items-center justify-center text-center gap-2 transition-colors",
                  isDragging
                    ? "border-[#7A5AF8] bg-[#EDE9FE]/50 dark:bg-[#7A5AF8]/15"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#111113] hover:border-[#7A5AF8]/60"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.vtt,.srt,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    applySelectedFile(file);
                    e.target.value = "";
                  }}
                />
                <div className="w-10 h-10 rounded-xl bg-[#EDE9FE] dark:bg-[#7A5AF8]/20 text-[#7A5AF8] dark:text-[#C4B5FD] flex items-center justify-center">
                  {selectedFile ? (
                    <FileCheck2 className="w-5 h-5" />
                  ) : (
                    <CloudUpload className="w-5 h-5" />
                  )}
                </div>
                {selectedFile ? (
                  <>
                    <p className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                      {selectedFile.name}
                    </p>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      {(selectedFile.size / 1024).toFixed(1)} KB • Click to replace
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[13.5px] font-medium text-slate-800 dark:text-slate-200">
                      Drag and drop transcript file or click to browse
                    </p>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      Supports .txt, .vtt, .srt, .json
                    </p>
                  </>
                )}
              </div>
            )}

            {activeTab === "paste" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="paste-transcript-area"
                  className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
                >
                  Transcript Text
                </label>
                <textarea
                  id="paste-transcript-area"
                  rows={5}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={`[00:00] Elena Lin: Welcome everyone to the Q4 sync.\n[00:35] Samir Patel: Let's review our search latency targets.`}
                  className="w-full p-3 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8] focus:ring-2 focus:ring-[#EDE9FE] dark:focus:ring-[#7A5AF8]/30"
                />
              </div>
            )}

            {activeTab === "manual" && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-summary-area"
                    className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
                  >
                    Meeting Summary / Agenda
                  </label>
                  <textarea
                    id="manual-summary-area"
                    rows={3}
                    value={manualSummary}
                    onChange={(e) => setManualSummary(e.target.value)}
                    placeholder="Enter key discussion points, decisions, or agenda overview..."
                    className="w-full p-3 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8] focus:ring-2 focus:ring-[#EDE9FE] dark:focus:ring-[#7A5AF8]/30"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-transcript-area"
                    className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
                  >
                    Optional Transcript Notes
                  </label>
                  <textarea
                    id="manual-transcript-area"
                    rows={3}
                    value={manualTranscript}
                    onChange={(e) => setManualTranscript(e.target.value)}
                    placeholder="Optional speaker lines (e.g. Elena Lin: We agreed on Friday launch)."
                    className="w-full p-3 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8] focus:ring-2 focus:ring-[#EDE9FE] dark:focus:ring-[#7A5AF8]/30"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="meeting-title-input"
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Meeting Title
              </label>
              <input
                id="meeting-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Q4 Product Roadmap Sync"
                className="w-full h-9 px-3 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl text-[13.5px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8] focus:ring-2 focus:ring-[#EDE9FE] dark:focus:ring-[#7A5AF8]/30"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
                Channel
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {CHANNEL_OPTIONS.map((ch) => {
                  const selected = channel === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className={cn(
                        "h-7 px-3 rounded-full border text-[12px] font-medium transition-colors",
                        selected
                          ? "border-[#7A5AF8] bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE]"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111113] text-slate-600 dark:text-slate-300 hover:border-slate-300"
                      )}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="create-participants-input"
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Participants
              </label>
              <div className="min-h-9 px-2.5 py-1.5 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl flex flex-wrap items-center gap-1.5 focus-within:border-[#7A5AF8]">
                {participants.map((person) => (
                  <span
                    key={person}
                    className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] text-[12px] font-medium"
                  >
                    <span>{person}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${person}`}
                      onClick={() =>
                        setParticipants((prev) =>
                          prev.filter((item) => item !== person)
                        )
                      }
                      className="hover:opacity-75"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  id="create-participants-input"
                  type="text"
                  value={participantInput}
                  onChange={(e) => setParticipantInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addParticipant(participantInput);
                    }
                  }}
                  onBlur={() => addParticipant(participantInput)}
                  placeholder="Type name and press Enter..."
                  className="flex-1 min-w-[140px] bg-transparent text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="create-tags-input"
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Topic Tags
              </label>
              <div className="min-h-9 px-2.5 py-1.5 bg-white dark:bg-[#111113] border border-slate-200 dark:border-slate-700 rounded-xl flex flex-wrap items-center gap-1.5 focus-within:border-[#7A5AF8]">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[12px] font-medium"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      aria-label={`Remove tag ${tag}`}
                      onClick={() =>
                        setTags((prev) => prev.filter((t) => t !== tag))
                      }
                      className="hover:opacity-75"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  id="create-tags-input"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                  onBlur={() => addTag(tagInput)}
                  placeholder="Add tag (e.g. Roadmap)..."
                  className="flex-1 min-w-[120px] bg-transparent text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                {tagInput.trim() && (
                  <button
                    type="button"
                    onClick={() => addTag(tagInput)}
                    className="text-[#7A5AF8] p-0.5"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 dark:bg-[#111113] border-t border-slate-200 dark:border-[#27272E] flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#18181B] text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] disabled:opacity-60 text-white text-[13px] font-medium inline-flex items-center gap-2 transition-all active:scale-[0.98]"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {submitting ? "Processing..." : "Process & Generate Notes"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
