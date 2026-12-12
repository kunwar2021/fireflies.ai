"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Loader2, MessageSquareText } from "lucide-react";
import { formatTimestamp } from "@/lib/format";
import type { AskFredMessageOut } from "@/lib/types";

interface AskFredPanelProps {
  messages: AskFredMessageOut[];
  loading: boolean;
  onAsk: (question: string) => Promise<void>;
  onSeek: (seconds: number) => void;
}

const QUICK_PROMPTS = [
  "Summarize decisions",
  "List blockers",
  "Draft follow-up email",
  "Who owns action items?",
];

function renderBoldMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AskFredPanel({
  messages,
  loading,
  onAsk,
  onSeek,
}: AskFredPanelProps) {
  const [question, setQuestion] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const submitQuestion = async (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || loading) return;
    setQuestion("");
    await onAsk(cleaned);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  return (
    <section className="bg-white dark:bg-[#1A1138] border border-slate-200 dark:border-[#2E2356] rounded-xl flex flex-col min-h-0 overflow-hidden h-full">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2E2356] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#7A5AF8] dark:text-[#C4B5FD] flex items-center justify-center">
            <MessageSquareText className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            AskFred
          </h2>
        </div>
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          AI Assistant
        </span>
      </div>

      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-[#2E2356] flex flex-wrap gap-1.5 shrink-0 no-print">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void submitQuestion(prompt)}
            className="h-7 px-2.5 rounded-full bg-slate-50 dark:bg-[#100730] hover:bg-[#EDE9FE] dark:hover:bg-[#7A5AF8]/20 hover:text-[#6938EF] dark:hover:text-[#DDD6FE] border border-slate-200 dark:border-slate-700 text-[11.5px] font-medium text-slate-700 dark:text-slate-300 transition-colors disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3.5 space-y-3"
      >
        {messages.length === 0 && !loading && (
          <div className="py-8 px-2 text-center space-y-1.5">
            <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
              Ask anything about this meeting
            </p>
            <p className="text-[12px] text-slate-400 dark:text-slate-500 leading-relaxed">
              AskFred answers with grounded quotes and clickable timestamps from the transcript.
            </p>
          </div>
        )}

        {messages.map((msg) =>
          msg.role === "user" ? (
            <div key={msg.id} className="flex justify-end">
              <div className="bg-[#7A5AF8] text-white rounded-xl rounded-tr-sm px-3 py-2 text-[13px] max-w-[90%] leading-snug">
                {msg.content}
              </div>
            </div>
          ) : (
            <div key={msg.id} className="flex justify-start">
              <div className="bg-slate-50 dark:bg-[#100730] border border-slate-200 dark:border-[#2E2356] text-slate-800 dark:text-slate-200 rounded-xl rounded-tl-sm px-3 py-2.5 text-[13px] space-y-2 max-w-[96%]">
                <p className="leading-relaxed whitespace-pre-wrap">
                  {renderBoldMarkdown(msg.content)}
                </p>
                {msg.citations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {msg.citations.map((cite, idx) => (
                      <button
                        key={`${msg.id}-cite-${idx}`}
                        type="button"
                        title={
                          cite.excerpt
                            ? `${cite.speaker_name}: ${cite.excerpt}`
                            : `Jump to ${cite.timestamp_label}`
                        }
                        onClick={() => onSeek(cite.timestamp_seconds)}
                        className="h-5 px-2 rounded-full bg-[#EDE9FE] dark:bg-[#7A5AF8]/25 text-[#6938EF] dark:text-[#DDD6FE] hover:bg-[#7A5AF8] hover:text-white text-[11px] font-medium tabular-nums inline-flex items-center gap-1 transition-colors"
                      >
                        <span>
                          [{cite.timestamp_label || formatTimestamp(cite.timestamp_seconds)}]
                        </span>
                        {cite.speaker_name && (
                          <span className="truncate max-w-[90px]">
                            {cite.speaker_name}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-50 dark:bg-[#100730] border border-slate-200 dark:border-[#2E2356] rounded-xl px-3 py-2 text-[12.5px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#7A5AF8]" />
              <span>Analyzing transcript...</span>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 dark:border-[#2E2356] shrink-0 no-print"
      >
        <div className="relative">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask anything about this meeting..."
            className="w-full h-9 pl-3 pr-10 bg-white dark:bg-[#100730] border border-slate-200 dark:border-slate-700 rounded-xl text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#7A5AF8]"
          />
          <button
            type="submit"
            disabled={!question.trim() || loading}
            aria-label="Send question"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg bg-[#7A5AF8] hover:bg-[#6938EF] disabled:opacity-40 text-white flex items-center justify-center transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </section>
  );
}
