import re
from typing import Any

from pydantic import BaseModel, Field

from app.models.meeting import Meeting, TranscriptSegment
from app.services.llm_client import call_llm_structured
from app.services.transcript_parser import format_timestamp

_STOPWORDS = {
    "a", "about", "an", "and", "anything", "are", "as", "at", "be", "by", "can", "cause", "caused",
    "could", "did", "do", "does", "doing", "everything", "explain", "find", "for", "from", "get",
    "give", "going", "had", "happen", "happened", "has", "have", "how", "i", "in", "is", "it",
    "list", "me", "mention", "mentioned", "my", "need", "needed", "of", "on", "or", "our", "say",
    "said", "should", "show", "talk", "talked", "tell", "that", "the", "their", "them", "there",
    "these", "they", "this", "to", "us", "was", "we", "were", "what", "when", "where", "which",
    "who", "why", "will", "with", "would", "you", "your",
}

_INTENT_META_TOKENS = {
    "action", "agree", "agreed", "approved", "assign", "assigned", "blocker", "blockers",
    "concluded", "cover", "date", "deadline", "decide", "decided", "decision", "decisions",
    "discuss", "discussed", "happen", "item", "items", "meeting", "mention", "owner",
    "plan", "planned", "problem", "problems", "respons", "responsible", "risk", "risks",
    "schedul", "schedule", "status", "summarize", "summary", "task", "tasks", "timeline",
}

_DECISION_CUES = ("decided", "decision", "agree", "agreed", "approved", "confirm", "confirmed", "going with", "let's go", "settled on", "ship")
_BLOCKER_CUES = ("blocker", "blocked", "risk", "issue", "concern", "worried", "delay", "problem", "bottleneck", "stuck", "dependency", "missing")
_ACTION_CUES = ("i'll", "i will", "we'll", "we need to", "can you", "todo", "action", "follow up", "send", "share", "prepare", "update")


class _LLMCitation(BaseModel):
    timestamp_seconds: float = Field(ge=0.0)
    speaker_name: str = ""
    excerpt: str = ""


class _LLMAskFredPayload(BaseModel):
    answer: str
    citations: list[_LLMCitation] = Field(default_factory=list)


def _stem(token: str) -> str:
    if len(token) > 5 and token.endswith("ing"):
        base = token[:-3]
        if len(base) >= 3 and base[-1] == base[-2] and base[-1] in {"b", "g", "m", "n", "p", "r", "t"}:
            base = base[:-1]
        return base
    if len(token) > 4 and token.endswith("ed"):
        return token[:-2]
    if len(token) > 4 and token.endswith("es"):
        return token[:-2]
    if len(token) > 3 and token.endswith("s"):
        return token[:-1]
    return token


def _tokenize_with_originals(text: str) -> dict[str, str]:
    # Maps stemmed token -> original lowercased word so user-facing messages never show clipped stems.
    mapping: dict[str, str] = {}
    for token in re.findall(r"[a-z0-9]{2,}", text.lower()):
        if token in _STOPWORDS:
            continue
        stemmed = _stem(token)
        if stemmed not in _STOPWORDS and stemmed not in mapping:
            mapping[stemmed] = token
    return mapping


def _tokenize(text: str) -> set[str]:
    return set(_tokenize_with_originals(text).keys())


def _build_citation(seg: TranscriptSegment) -> dict[str, Any]:
    excerpt = seg.text.strip()
    if len(excerpt) > 130:
        excerpt = excerpt[:127].rstrip() + "..."
    return {
        "timestamp_seconds": round(seg.start_time_seconds, 1),
        "timestamp_label": format_timestamp(seg.start_time_seconds),
        "speaker_name": seg.speaker_name,
        "excerpt": excerpt,
        "segment_id": seg.id,
    }


def _score_segments(
    question: str,
    segments: list[TranscriptSegment],
    cue_words: tuple[str, ...] = (),
) -> list[tuple[float, TranscriptSegment]]:
    q_tokens = _tokenize(question)
    topic_tokens = q_tokens - _INTENT_META_TOKENS
    effective_tokens = topic_tokens if topic_tokens else q_tokens
    q_ordered = [
        t for t in re.findall(r"[a-z0-9]{2,}", question.lower())
        if t not in _STOPWORDS and t not in _INTENT_META_TOKENS
    ]
    topic_bigrams = [
        f"{q_ordered[i]} {q_ordered[i + 1]}" for i in range(len(q_ordered) - 1)
    ]
    q_lower = question.lower()
    q_words = set(re.findall(r"[a-z0-9]{2,}", q_lower))
    scored: list[tuple[float, TranscriptSegment]] = []

    for seg in segments:
        seg_lower = seg.text.lower()
        seg_tokens = _tokenize(seg.text)
        overlap = len(effective_tokens & seg_tokens)
        score = float(overlap) * 4.5

        for phrase in topic_bigrams:
            if phrase in seg_lower:
                score += 6.0

        speaker_parts = [p.lower() for p in seg.speaker_name.split() if len(p) > 2]
        if any(part in q_words for part in speaker_parts):
            score += 3.5

        if cue_words:
            cue_hits = sum(1 for cue in cue_words if cue in seg_lower)
            score += cue_hits * (1.0 if topic_tokens else 2.5)

        if seg.is_highlighted:
            score += 0.5

        scored.append((score, seg))

    scored.sort(key=lambda item: (-item[0], item[1].sequence_order))
    return scored


def _answer_follow_up_email(meeting: Meeting, segments: list[TranscriptSegment]) -> tuple[str, list[dict[str, Any]]]:
    participant_names = ", ".join(p.name for p in meeting.participants) or "Team"
    decision_ranked = _score_segments("decisions agreed approved", segments, _DECISION_CUES)
    top_segs = [seg for score, seg in decision_ranked if score > 0][:3] or segments[:2]
    citations = [_build_citation(seg) for seg in top_segs]

    highlights = "\n".join(
        f"- {seg.speaker_name} noted: \"{seg.text.strip()}\" [{format_timestamp(seg.start_time_seconds)}]"
        for seg in top_segs
    )
    if meeting.action_items:
        tasks = "\n".join(
            f"- {item.assignee_name or 'Team'}: {item.description}"
            + (f" (Due: {item.due_date})" if item.due_date else "")
            + (f" [{format_timestamp(item.source_timestamp_seconds)}]" if item.source_timestamp_seconds is not None else "")
            for item in meeting.action_items[:6]
        )
    else:
        tasks = "- No formal action items captured yet."

    email_body = (
        f"**Subject:** Follow-up & Next Steps — {meeting.title}\n\n"
        f"Hi {participant_names},\n\n"
        f"Thanks for joining **{meeting.title}**. Here is a quick recap from our session:\n\n"
        f"**Overview:**\n{meeting.summary_overview}\n\n"
        f"**Key Points & Decisions:**\n{highlights}\n\n"
        f"**Action Items:**\n{tasks}\n\n"
        "Let me know if I missed anything!"
    )
    return email_body, citations


def _answer_deterministic(meeting: Meeting, question: str) -> tuple[str, list[dict[str, Any]]]:
    segments = list(meeting.transcript_segments)
    if not segments:
        return (
            f"I don't see any transcript segments recorded for **{meeting.title}** yet, "
            "so I can't cite specific moments from the call.",
            [],
        )

    q_lower = question.lower()
    if any(term in q_lower for term in ("follow-up email", "follow up email", "draft email", "write an email", "recap email")):
        return _answer_follow_up_email(meeting, segments)

    q_token_map = _tokenize_with_originals(question)
    q_tokens = set(q_token_map.keys())
    topic_tokens = q_tokens - _INTENT_META_TOKENS
    transcript_vocab: set[str] = set()
    for seg in segments:
        transcript_vocab |= _tokenize(seg.text) | _tokenize(seg.speaker_name)
    missing_tokens = topic_tokens - transcript_vocab

    when_cues = (
        "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
        "today", "tomorrow", "next week", "october", "november", "december", "move", "date",
    )
    temporal_cues = (
        when_cues
        if any(w in q_lower for w in ("when", "date", "deadline", "day", "time", "schedule", "timeline"))
        else ()
    )
    action_intent_cues = (
        _ACTION_CUES
        if any(w in q_lower for w in ("who", "did", "will", "do"))
        else ()
    )
    combined_cues = temporal_cues + action_intent_cues

    if topic_tokens and missing_tokens:
        ranked_partial = _score_segments(question, segments, combined_cues)
        direct_matches = [seg for score, seg in ranked_partial if score >= 3.5][:3]
        partial_segs = list(direct_matches)

        if len(partial_segs) == 1:
            next_seg = next(
                (s for s in segments if s.sequence_order == partial_segs[0].sequence_order + 1),
                None,
            )
            if (
                next_seg
                and re.search(r"\b(that|it|this)\b", next_seg.text.lower())
                and any(cue in next_seg.text.lower() for cue in _ACTION_CUES + ("i can", "yes", "agreed"))
            ):
                partial_segs.append(next_seg)

        if len(partial_segs) < 3:
            seen_ids = {s.id for s in partial_segs}
            min_score = 2.0 if direct_matches else 0.01
            for score, seg in ranked_partial:
                if score >= min_score and seg.id not in seen_ids:
                    partial_segs.append(seg)
                    seen_ids.add(seg.id)
                    if len(partial_segs) >= 3:
                        break

        missing_words = [
            q_token_map[tok] for tok in q_token_map if tok in missing_tokens
        ]
        missing_label = ", ".join(missing_words)
        if not partial_segs:
            return (
                f"This wasn't discussed in **{meeting.title}** (no mention of *{missing_label}* in the transcript).",
                [],
            )

        citations = [_build_citation(seg) for seg in partial_segs]
        lines = [
            f"- **{seg.speaker_name}** [{format_timestamp(seg.start_time_seconds)}]: {seg.text.strip()}"
            for seg in partial_segs
        ]
        return (
            f"No exact match for *{missing_label}* in **{meeting.title}**. "
            f"Here are the closest related lines from the transcript:\n\n" + "\n".join(lines),
            citations,
        )

    if any(term in q_lower for term in ("decision", "decided", "agreed", "approved", "concluded")):
        ranked = _score_segments(question, segments, _DECISION_CUES)
        selected = [seg for score, seg in ranked if score > 0][:4] or segments[:3]
        citations = [_build_citation(seg) for seg in selected]
        lines = [
            f"- **{seg.speaker_name}** [{format_timestamp(seg.start_time_seconds)}]: {seg.text.strip()}"
            for seg in selected
        ]
        answer = f"Here are the key decisions and points of alignment from **{meeting.title}**:\n\n" + "\n".join(lines)
        return answer, citations

    if any(term in q_lower for term in ("blocker", "risk", "issue", "concern", "problem", "challenge")):
        ranked = _score_segments(question, segments, _BLOCKER_CUES)
        selected = [seg for score, seg in ranked if score > 0][:4]
        if not selected:
            return (
                f"No major blockers or risks stood out explicitly in **{meeting.title}**. "
                f"Overall sentiment was **{meeting.sentiment}**.",
                [_build_citation(segments[0])],
            )
        citations = [_build_citation(seg) for seg in selected]
        lines = [
            f"- **{seg.speaker_name}** [{format_timestamp(seg.start_time_seconds)}]: {seg.text.strip()}"
            for seg in selected
        ]
        answer = f"Here are the blockers and risks raised during **{meeting.title}**:\n\n" + "\n".join(lines)
        return answer, citations

    if any(term in q_lower for term in ("action item", "next step", "todo", "task", "assigned")):
        if meeting.action_items:
            lines = []
            citations: list[dict[str, Any]] = []
            seen_ts: set[float] = set()
            for item in meeting.action_items[:6]:
                ts_label = ""
                if item.source_timestamp_seconds is not None:
                    ts_label = f" [{format_timestamp(item.source_timestamp_seconds)}]"
                    if item.source_timestamp_seconds not in seen_ts:
                        seen_ts.add(item.source_timestamp_seconds)
                        matching = min(
                            segments,
                            key=lambda s: abs(s.start_time_seconds - item.source_timestamp_seconds),
                        )
                        citations.append(_build_citation(matching))
                owner = item.assignee_name or "Unassigned"
                due = f" — due {item.due_date}" if item.due_date else ""
                lines.append(f"- **{owner}**: {item.description}{due}{ts_label}")
            return (
                f"There are **{len(meeting.action_items)}** action items tracked for **{meeting.title}**:\n\n"
                + "\n".join(lines),
                citations,
            )

        ranked = _score_segments(question, segments, _ACTION_CUES)
        selected = [seg for score, seg in ranked if score > 0][:3] or segments[-2:]
        citations = [_build_citation(seg) for seg in selected]
        lines = [
            f"- **{seg.speaker_name}** [{format_timestamp(seg.start_time_seconds)}]: {seg.text.strip()}"
            for seg in selected
        ]
        return "Here are the relevant follow-ups mentioned in the transcript:\n\n" + "\n".join(lines), citations

    # General semantic/token-overlap Q&A
    effective_tokens = topic_tokens if topic_tokens else q_tokens
    if not effective_tokens:
        return (
            f"This wasn't discussed in **{meeting.title}**.",
            [],
        )

    when_cues = (
        "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
        "today", "tomorrow", "next week", "october", "november", "december", "move", "date",
    )
    active_cues = (
        when_cues
        if any(w in q_lower for w in ("when", "date", "deadline", "day", "time", "schedule", "timeline"))
        else ()
    )
    ranked = _score_segments(question, segments, active_cues)
    selected = [seg for score, seg in ranked if score > 0][:3]
    if not selected:
        return (
            f"This wasn't discussed in **{meeting.title}**.",
            [],
        )

    top_seg = selected[0]
    top_ts = format_timestamp(top_seg.start_time_seconds)
    citations = [_build_citation(seg) for seg in selected]
    if len(selected) == 1:
        return f"**{top_seg.speaker_name}** [{top_ts}]: {top_seg.text.strip()}", citations

    follow_ups = "\n".join(
        f"- **{seg.speaker_name}** [{format_timestamp(seg.start_time_seconds)}]: {seg.text.strip()}"
        for seg in selected[1:]
    )
    return (
        f"**{top_seg.speaker_name}** [{top_ts}]: {top_seg.text.strip()}\n\nRelated context:\n{follow_ups}",
        citations,
    )


def generate_ask_fred_reply(meeting: Meeting, question: str) -> tuple[str, list[dict[str, Any]]]:
    """Generate a grounded AskFred answer with verified [MM:SS] citations."""
    segments = list(meeting.transcript_segments)
    if not segments:
        return _answer_deterministic(meeting, question)

    transcript_context = "\n".join(
        f"[{format_timestamp(s.start_time_seconds)}] ({round(s.start_time_seconds, 1)}s) {s.speaker_name}: {s.text}"
        for s in segments[:3000]
    )
    system_prompt = (
        "You are AskFred, a precise meeting assistant. Answer the user's question directly and concisely "
        "in 1-2 sentences using ONLY the provided meeting transcript. Give a direct natural-language answer "
        "with inline [MM:SS] citations (for example: 'The launch is next Tuesday [00:29].') instead of listing "
        "loosely matching transcript lines. If the meeting transcript does not cover or answer the question "
        "(for example asking about a salary budget when only launch ads budget was discussed), clearly state "
        "that it was not discussed in the meeting and return an empty citations array. "
        "Return strict JSON matching: "
        '{"answer": string, "citations": [{"timestamp_seconds": number, "speaker_name": string, "excerpt": string}]}.'
    )
    user_prompt = (
        f"Meeting: {meeting.title}\n"
        f"Duration seconds: {meeting.duration_seconds}\n"
        f"Summary: {meeting.summary_overview}\n\n"
        f"Transcript:\n{transcript_context}\n\n"
        f"Question: {question}"
    )

    llm_reply = call_llm_structured(system_prompt, user_prompt, _LLMAskFredPayload)
    if llm_reply is None:
        return _answer_deterministic(meeting, question)

    max_dur = float(max(meeting.duration_seconds, 1))
    citations: list[dict[str, Any]] = []
    for cit in llm_reply.citations[:5]:
        clamped_ts = round(max(0.0, min(cit.timestamp_seconds, max_dur)), 1)
        nearest_seg = min(segments, key=lambda s: abs(s.start_time_seconds - clamped_ts))
        citations.append(
            {
                "timestamp_seconds": clamped_ts,
                "timestamp_label": format_timestamp(clamped_ts),
                "speaker_name": cit.speaker_name or nearest_seg.speaker_name,
                "excerpt": cit.excerpt or nearest_seg.text[:120],
                "segment_id": nearest_seg.id,
            }
        )

    return llm_reply.answer.strip(), citations
