import math
import re
from collections import Counter
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, Field

from app.services.llm_client import call_llm_structured
from app.services.transcript_parser import ParsedSegment, format_timestamp

_STOPWORDS = {
    "a", "about", "above", "actually", "after", "again", "all", "also", "am", "an", "and",
    "any", "are", "around", "as", "at", "be", "because", "been", "before", "being", "between",
    "both", "but", "by", "can", "could", "did", "do", "does", "doing", "done", "down", "during",
    "each", "even", "few", "for", "from", "further", "get", "getting", "go", "going", "gonna",
    "got", "great", "had", "has", "have", "having", "he", "her", "here", "hers", "him", "his",
    "how", "i", "if", "in", "into", "is", "it", "its", "just", "kind", "know", "let", "like",
    "likely", "look", "looks", "make", "making", "many", "may", "maybe", "me", "might", "more",
    "most", "much", "must", "my", "need", "needs", "next", "no", "not", "now", "of", "off", "oh",
    "ok", "okay", "on", "once", "one", "only", "or", "other", "our", "out", "over", "own",
    "pretty", "put", "quite", "really", "right", "said", "same", "say", "saying", "see", "she",
    "should", "so", "some", "something", "still", "such", "sure", "take", "taking", "talk",
    "talking", "tell", "than", "thank", "thanks", "that", "the", "their", "them", "then",
    "there", "these", "they", "thing", "things", "think", "thinking", "this", "those", "though",
    "through", "time", "to", "today", "too", "two", "under", "until", "up", "us", "use", "very",
    "want", "was", "way", "we", "well", "were", "what", "when", "where", "which", "while", "who",
    "why", "will", "with", "work", "working", "would", "yeah", "yes", "yet", "you", "your",
}

_POSITIVE_TERMS = {
    "aligned", "approved", "awesome", "clear", "completed", "confident", "excited", "fast",
    "good", "great", "growth", "happy", "helpful", "impressive", "improved", "love", "nice",
    "positive", "progress", "ready", "resolved", "ship", "shipped", "smooth", "solid",
    "strong", "success", "successful", "win", "works",
}

_CONCERN_TERMS = {
    "blocked", "blocker", "bottleneck", "bug", "concern", "concerned", "confused", "delay",
    "delayed", "difficult", "drop", "error", "fail", "failed", "failing", "friction", "hard",
    "issue", "issues", "missing", "problem", "problems", "risk", "risks", "slow", "stuck",
    "timeout", "urgent", "warning", "worried", "worry",
}

_COMMITMENT_PATTERNS = [
    re.compile(r"\b(?:i'll|i will|i can|let me|i'm going to)\s+([^.!?]{8,140})", re.IGNORECASE),
    re.compile(r"\b(?:we'll|we will|we need to|we should|let's)\s+([^.!?]{8,140})", re.IGNORECASE),
    re.compile(r"\b(?:can you|could you|please)\s+([^.!?]{8,140})", re.IGNORECASE),
    re.compile(r"\b(?:action item|todo|follow up on|make sure to)\s*:?\s*([^.!?]{8,140})", re.IGNORECASE),
]

_DUE_DATE_RE = re.compile(
    r"\b(by\s+(?:monday|tuesday|wednesday|thursday|friday|eod|end of day|end of week|tomorrow|next week|q[1-4])|tomorrow|next week|this week|this sprint|end of week)\b",
    re.IGNORECASE,
)


class _LLMChapter(BaseModel):
    title: str
    summary: str
    start_time_seconds: float = Field(ge=0.0)
    end_time_seconds: float = Field(ge=0.0)


class _LLMActionItem(BaseModel):
    assignee_name: str | None = None
    description: str
    due_date: str | None = None
    priority: Literal["low", "medium", "high"] = "medium"
    source_timestamp_seconds: float | None = Field(default=None, ge=0.0)


class _LLMSummaryPayload(BaseModel):
    summary_overview: str
    summary_bullets: list[str]
    sentiment: Literal["positive", "neutral", "mixed", "concerned"]
    chapters: list[_LLMChapter]
    action_items: list[_LLMActionItem]


@dataclass
class GeneratedChapter:
    title: str
    summary: str
    start_time_seconds: float
    end_time_seconds: float


@dataclass
class GeneratedActionItem:
    assignee_name: str | None
    description: str
    due_date: str | None
    priority: str
    source_timestamp_seconds: float | None


@dataclass
class GeneratedMeetingInsights:
    summary_overview: str
    summary_bullets: list[str]
    sentiment: str
    chapters: list[GeneratedChapter]
    action_items: list[GeneratedActionItem]


def _clamp(value: float, max_val: float) -> float:
    return round(max(0.0, min(value, max_val)), 1)


def _extract_keywords(texts: list[str], top_n: int = 5) -> list[str]:
    counts: Counter[str] = Counter()
    for text in texts:
        for token in re.findall(r"[A-Za-z][A-Za-z0-9\-]{2,}", text.lower()):
            if token not in _STOPWORDS:
                counts[token] += 1
    return [word for word, _ in counts.most_common(top_n)]


def _analyze_sentiment(segments: list[ParsedSegment]) -> str:
    pos = 0
    neg = 0
    for seg in segments:
        tokens = re.findall(r"[a-z]+", seg.text.lower())
        pos += sum(1 for t in tokens if t in _POSITIVE_TERMS)
        neg += sum(1 for t in tokens if t in _CONCERN_TERMS)

    if pos == 0 and neg == 0:
        return "neutral"
    if pos >= neg * 2 and pos >= 3:
        return "positive"
    if neg > pos * 1.5 and neg >= 3:
        return "concerned"
    if pos >= 2 and neg >= 2:
        return "mixed"
    return "positive" if pos > neg else "neutral"


def _build_chapters(segments: list[ParsedSegment], duration_seconds: int) -> list[GeneratedChapter]:
    if not segments:
        return []

    target_chapters = min(4, max(2, math.ceil(len(segments) / 4)))
    if len(segments) <= 2:
        target_chapters = 1

    chunk_size = math.ceil(len(segments) / target_chapters)
    chapters: list[GeneratedChapter] = []

    for idx in range(0, len(segments), chunk_size):
        group = segments[idx : idx + chunk_size]
        start_sec = round(group[0].start_time_seconds, 1)
        end_sec = round(max(group[-1].end_time_seconds, float(duration_seconds) if idx + chunk_size >= len(segments) else group[-1].end_time_seconds), 1)
        keywords = _extract_keywords([s.text for s in group], top_n=3)
        if keywords:
            title_words = " & ".join(w.capitalize() for w in keywords[:2])
            title = f"{title_words} Discussion"
        else:
            title = f"Part {len(chapters) + 1}"

        # Pick the most informative sentence in the window as chapter summary
        best_seg = max(group, key=lambda s: len(s.text.split()))
        summary_text = best_seg.text.strip()
        if len(summary_text) > 180:
            summary_text = summary_text[:177].rstrip() + "..."

        chapters.append(
            GeneratedChapter(
                title=title,
                summary=summary_text,
                start_time_seconds=start_sec,
                end_time_seconds=end_sec,
            )
        )

    return chapters


def _extract_action_items(
    segments: list[ParsedSegment],
    speaker_names: list[str],
) -> list[GeneratedActionItem]:
    items: list[GeneratedActionItem] = []
    seen_descriptions: set[str] = set()
    first_names = {name.split()[0].lower(): name for name in speaker_names if name.strip()}

    for seg in segments:
        sentences = re.split(r"(?<=[.!?])\s+", seg.text.strip())
        for sentence in sentences:
            cleaned = sentence.strip()
            if len(cleaned) < 12:
                continue

            matched_task: str | None = None
            is_request = False
            for idx, pattern in enumerate(_COMMITMENT_PATTERNS):
                m = pattern.search(cleaned)
                if m:
                    matched_task = m.group(1).strip(" .,:;")
                    is_request = idx == 2  # "can you / could you / please"
                    break

            if not matched_task or len(matched_task.split()) < 3:
                continue

            normalized_key = matched_task.lower()[:60]
            if normalized_key in seen_descriptions:
                continue
            seen_descriptions.add(normalized_key)

            # Determine assignee: look for a mentioned participant name, else speaker for self-commitments
            assignee: str | None = None
            lower_sentence = cleaned.lower()
            for first_name, full_name in first_names.items():
                if re.search(rf"\b{re.escape(first_name)}\b", lower_sentence):
                    if full_name != seg.speaker_name or not is_request:
                        assignee = full_name
                        break
            if assignee is None and not is_request:
                assignee = seg.speaker_name

            due_match = _DUE_DATE_RE.search(cleaned)
            due_date = due_match.group(1).strip().title() if due_match else None

            if any(w in lower_sentence for w in ("urgent", "asap", "blocker", "today", "immediately", "critical")):
                priority = "high"
            elif any(w in lower_sentence for w in ("eventually", "later", "nice to have", "backlog")):
                priority = "low"
            else:
                priority = "medium"

            description = matched_task[0].upper() + matched_task[1:]
            items.append(
                GeneratedActionItem(
                    assignee_name=assignee,
                    description=description,
                    due_date=due_date,
                    priority=priority,
                    source_timestamp_seconds=round(seg.start_time_seconds, 1),
                )
            )
            if len(items) >= 8:
                return items

    return items


def _build_bullets(segments: list[ParsedSegment]) -> list[str]:
    if not segments:
        return []

    signal_words = {
        "decided", "decision", "agree", "agreed", "launch", "ship", "target", "goal",
        "metric", "budget", "blocker", "risk", "priority", "milestone", "deadline",
        "plan", "confirm", "approved", "next", "focus",
    }
    scored: list[tuple[int, int, ParsedSegment]] = []
    for idx, seg in enumerate(segments):
        words = seg.text.split()
        if len(words) < 6:
            continue
        score = sum(1 for w in re.findall(r"[a-z]+", seg.text.lower()) if w in signal_words)
        if seg.is_highlighted:
            score += 3
        score += min(3, len(words) // 12)
        scored.append((score, idx, seg))

    if not scored:
        scored = [(1, idx, seg) for idx, seg in enumerate(segments[:4])]

    top_selected = sorted(
        sorted(scored, key=lambda item: (-item[0], item[1]))[:5],
        key=lambda item: item[1],
    )
    bullets: list[str] = []
    for _, _, seg in top_selected:
        snippet = seg.text.strip()
        if len(snippet) > 155:
            snippet = snippet[:152].rstrip() + "..."
        bullets.append(f"{seg.speaker_name} ({format_timestamp(seg.start_time_seconds)}): {snippet}")
    return bullets


def _generate_deterministic_summary(
    title: str,
    segments: list[ParsedSegment],
    duration_seconds: int,
) -> GeneratedMeetingInsights:
    if not segments:
        return GeneratedMeetingInsights(
            summary_overview=f"Meeting '{title}' recorded without transcript segments.",
            summary_bullets=[],
            sentiment="neutral",
            chapters=[],
            action_items=[],
        )

    speakers = list(dict.fromkeys(s.speaker_name for s in segments))
    keywords = _extract_keywords([s.text for s in segments], top_n=4)
    sentiment = _analyze_sentiment(segments)
    chapters = _build_chapters(segments, duration_seconds)
    action_items = _extract_action_items(segments, speakers)
    bullets = _build_bullets(segments)

    topic_phrase = ", ".join(keywords[:3]) if keywords else "project updates and coordination"
    speaker_phrase = ", ".join(speakers[:4])
    if len(speakers) > 4:
        speaker_phrase += f", and {len(speakers) - 4} others"

    overview = (
        f"During '{title}' ({format_timestamp(duration_seconds)}), {speaker_phrase} "
        f"discussed {topic_phrase}. "
        f"The conversation maintained a {sentiment} tone and surfaced {len(action_items)} "
        f"follow-up action item{'s' if len(action_items) != 1 else ''} across {len(chapters)} topic chapters."
    )

    return GeneratedMeetingInsights(
        summary_overview=overview,
        summary_bullets=bullets,
        sentiment=sentiment,
        chapters=chapters,
        action_items=action_items,
    )


def generate_meeting_insights(
    title: str,
    segments: list[ParsedSegment],
    duration_seconds: int,
) -> GeneratedMeetingInsights:
    """Generate summary, bullets, sentiment, chapters, and action items (LLM or deterministic)."""
    if not segments:
        return _generate_deterministic_summary(title, segments, duration_seconds)

    transcript_lines = "\n".join(
        f"[{format_timestamp(s.start_time_seconds)} - {format_timestamp(s.end_time_seconds)}] {s.speaker_name}: {s.text}"
        for s in segments[:3000]
    )
    system_prompt = (
        "You are an expert meeting assistant. Return valid JSON matching the requested schema. "
        "Keep timestamps strictly within [0, duration_seconds]."
    )
    user_prompt = (
        f"Meeting title: {title}\n"
        f"Total duration_seconds: {duration_seconds}\n\n"
        "Return JSON with keys:\n"
        "- summary_overview (2-3 sentence string)\n"
        "- summary_bullets (4-6 concise strings)\n"
        "- sentiment ('positive' | 'neutral' | 'mixed' | 'concerned')\n"
        "- chapters (3-5 objects: title, summary, start_time_seconds, end_time_seconds)\n"
        "- action_items (objects: assignee_name, description, due_date, priority ['low'|'medium'|'high'], source_timestamp_seconds)\n\n"
        f"Transcript:\n{transcript_lines}"
    )

    llm_result = call_llm_structured(system_prompt, user_prompt, _LLMSummaryPayload)
    if llm_result is None:
        return _generate_deterministic_summary(title, segments, duration_seconds)

    max_dur = float(max(duration_seconds, 1))
    chapters = [
        GeneratedChapter(
            title=ch.title.strip() or "Topic Chapter",
            summary=ch.summary.strip(),
            start_time_seconds=_clamp(ch.start_time_seconds, max_dur),
            end_time_seconds=max(_clamp(ch.start_time_seconds, max_dur), _clamp(ch.end_time_seconds, max_dur)),
        )
        for ch in llm_result.chapters
    ]
    action_items = [
        GeneratedActionItem(
            assignee_name=item.assignee_name,
            description=item.description.strip(),
            due_date=item.due_date,
            priority=item.priority,
            source_timestamp_seconds=(
                _clamp(item.source_timestamp_seconds, max_dur)
                if item.source_timestamp_seconds is not None
                else None
            ),
        )
        for item in llm_result.action_items
        if item.description.strip()
    ]

    return GeneratedMeetingInsights(
        summary_overview=llm_result.summary_overview.strip(),
        summary_bullets=[b.strip() for b in llm_result.summary_bullets if b.strip()],
        sentiment=llm_result.sentiment,
        chapters=chapters,
        action_items=action_items,
    )
