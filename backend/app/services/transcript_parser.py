import json
import re
from dataclasses import dataclass

WORDS_PER_SECOND = 140.0 / 60.0
MIN_SEGMENT_DURATION = 3.0

AVATAR_PALETTE = [
    "#6366f1",  # Indigo
    "#ec4899",  # Pink
    "#14b8a6",  # Teal
    "#f59e0b",  # Amber
    "#3b82f6",  # Blue
    "#8b5cf6",  # Violet
    "#10b981",  # Emerald
    "#f97316",  # Orange
]

_VTT_CUE_RE = re.compile(
    r"^\s*(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}\s*-->\s*(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}"
)
_VTT_VOICE_RE = re.compile(r"^<v(?:\.[^>\s]+)?\s+([^>]+)>(.*)$", re.DOTALL)
_VTT_TAG_RE = re.compile(r"</?[^>]+>")

_TS_PREFIX_BRACKET_RE = re.compile(
    r"^\s*[\[\(](\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)[\]\)]\s*(.+)$"
)
_TS_SPEAKER_PAREN_RE = re.compile(
    r"^\s*([^:\[\]()]{1,40}?)\s*[\[\(](\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)[\]\)]\s*:\s*(.+)$"
)
_TS_DASH_PREFIX_RE = re.compile(
    r"^\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*(?:-|\u2013|\u2014)?\s+(.+)$"
)
_SPEAKER_COLON_RE = re.compile(r"^([A-Za-z][A-Za-z0-9 .'\-]{0,38})\s*:\s+(.+)$")


@dataclass
class ParsedSegment:
    speaker_name: str
    start_time_seconds: float
    end_time_seconds: float
    text: str
    is_highlighted: bool = False


@dataclass
class ParticipantStat:
    name: str
    email: str | None
    role: str | None
    avatar_color: str
    talk_time_seconds: float
    talk_percentage: float


def format_timestamp(seconds: float) -> str:
    total = max(0, int(round(seconds)))
    hours, rem = divmod(total, 3600)
    minutes, secs = divmod(rem, 60)
    if hours > 0:
        return f"{hours:02d}:{minutes:02d}:{secs:02d}"
    return f"{minutes:02d}:{secs:02d}"


def parse_timestamp_to_seconds(value: str | int | float) -> float:
    if isinstance(value, (int, float)):
        return max(0.0, float(value))
    raw = str(value).strip().replace(",", ".")
    parts = raw.split(":")
    try:
        if len(parts) == 2:
            minutes, secs = int(parts[0]), float(parts[1])
            return round(max(0.0, minutes * 60 + secs), 2)
        if len(parts) == 3:
            hours, minutes, secs = int(parts[0]), int(parts[1]), float(parts[2])
            return round(max(0.0, hours * 3600 + minutes * 60 + secs), 2)
        return round(max(0.0, float(raw)), 2)
    except ValueError as exc:
        raise ValueError(f"Invalid timestamp format: {value!r}") from exc


def estimate_duration_seconds(text: str) -> float:
    word_count = len(text.split())
    return round(max(MIN_SEGMENT_DURATION, word_count / WORDS_PER_SECOND), 1)


def _split_speaker_and_text(raw_text: str, default_speaker: str = "Speaker 1") -> tuple[str, str]:
    match = _SPEAKER_COLON_RE.match(raw_text.strip())
    if match:
        candidate = match.group(1).strip()
        body = match.group(2).strip()
        # Reject common prose prefixes or URLs misidentified as speaker labels
        if len(candidate.split()) <= 4 and candidate.lower() not in {"http", "https", "note"}:
            return candidate, body
    return default_speaker, raw_text.strip()


def _detect_format(content: str, filename: str | None = None) -> str:
    if filename:
        lower_name = filename.lower().strip()
        if lower_name.endswith(".vtt"):
            return "vtt"
        if lower_name.endswith(".srt"):
            return "srt"
        if lower_name.endswith(".json"):
            return "json"
        if lower_name.endswith(".txt"):
            return "txt"

    stripped = content.lstrip()
    first_line = stripped.splitlines()[0] if stripped else ""
    if stripped.upper().startswith("WEBVTT"):
        return "vtt"
    if _TS_PREFIX_BRACKET_RE.match(first_line):
        return "txt"
    if stripped.startswith("{") or (
        stripped.startswith("[") and not re.match(r"^\[[^\]]+\]\s*:", first_line)
    ):
        return "json"
    if re.search(r"^\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->", stripped, re.MULTILINE):
        return "srt"
    if _VTT_CUE_RE.search(stripped):
        return "vtt"
    return "txt"


def _parse_vtt(content: str) -> list[ParsedSegment]:
    lines = content.lstrip("\ufeff").splitlines()
    segments: list[ParsedSegment] = []
    i = 0
    total = len(lines)

    while i < total:
        line = lines[i].strip()
        if not line or line.upper().startswith(("WEBVTT", "NOTE", "STYLE", "REGION")):
            if line.upper().startswith(("NOTE", "STYLE", "REGION")):
                i += 1
                while i < total and lines[i].strip():
                    i += 1
            i += 1
            continue

        if _VTT_CUE_RE.match(line):
            time_part = line.split("-->")
            start_raw = time_part[0].strip().split()[0]
            end_raw = time_part[1].strip().split()[0]
            start_sec = parse_timestamp_to_seconds(start_raw)
            end_sec = parse_timestamp_to_seconds(end_raw)

            i += 1
            cue_lines: list[str] = []
            while i < total and lines[i].strip():
                cue_lines.append(lines[i].strip())
                i += 1

            raw_cue = " ".join(cue_lines).strip()
            if not raw_cue:
                continue

            speaker = "Speaker 1"
            voice_match = _VTT_VOICE_RE.match(raw_cue)
            if voice_match:
                speaker = voice_match.group(1).strip()
                clean_text = _VTT_TAG_RE.sub("", voice_match.group(2)).strip()
            else:
                stripped_tags = _VTT_TAG_RE.sub("", raw_cue).strip()
                speaker, clean_text = _split_speaker_and_text(stripped_tags, default_speaker="Speaker 1")

            if clean_text:
                if end_sec <= start_sec:
                    end_sec = round(start_sec + estimate_duration_seconds(clean_text), 2)
                segments.append(
                    ParsedSegment(
                        speaker_name=speaker,
                        start_time_seconds=start_sec,
                        end_time_seconds=end_sec,
                        text=clean_text,
                    )
                )
        else:
            i += 1

    return segments


def _parse_srt(content: str) -> list[ParsedSegment]:
    blocks = re.split(r"\r?\n\s*\r?\n", content.lstrip("\ufeff").strip())
    segments: list[ParsedSegment] = []

    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue

        cue_idx = 0
        if lines[0].isdigit() and len(lines) > 1:
            cue_idx = 1

        if cue_idx >= len(lines) or "-->" not in lines[cue_idx]:
            continue

        start_raw, end_raw = [part.strip().split()[0] for part in lines[cue_idx].split("-->", 1)]
        start_sec = parse_timestamp_to_seconds(start_raw)
        end_sec = parse_timestamp_to_seconds(end_raw)
        body = " ".join(lines[cue_idx + 1 :]).strip()
        if not body:
            continue

        # Handle "[Speaker]: text" as well as "Speaker: text"
        bracket_speaker = re.match(r"^\[([^\]]+)\]\s*:\s*(.+)$", body)
        if bracket_speaker:
            speaker = bracket_speaker.group(1).strip()
            clean_text = bracket_speaker.group(2).strip()
        else:
            speaker, clean_text = _split_speaker_and_text(body, default_speaker="Speaker 1")

        clean_text = _VTT_TAG_RE.sub("", clean_text).strip()
        if not clean_text:
            continue

        if end_sec <= start_sec:
            end_sec = round(start_sec + estimate_duration_seconds(clean_text), 2)
        segments.append(
            ParsedSegment(
                speaker_name=speaker,
                start_time_seconds=start_sec,
                end_time_seconds=end_sec,
                text=clean_text,
            )
        )

    return segments


def _parse_json(content: str) -> list[ParsedSegment]:
    try:
        payload = json.loads(content.lstrip("\ufeff"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"Malformed JSON transcript: {exc.msg}") from exc

    if isinstance(payload, dict):
        items = (
            payload.get("segments")
            or payload.get("utterances")
            or payload.get("transcript")
            or payload.get("items")
        )
    elif isinstance(payload, list):
        items = payload
    else:
        items = None

    if not isinstance(items, list):
        raise ValueError("JSON transcript must be an array or contain a 'segments'/'utterances' list.")

    drafts: list[tuple[str, float | None, float | None, str, bool]] = []
    for entry in items:
        if not isinstance(entry, dict):
            continue
        raw_text = (
            entry.get("text")
            or entry.get("content")
            or entry.get("utterance")
            or entry.get("line")
            or ""
        )
        text = str(raw_text).strip()
        if not text:
            continue

        speaker = str(
            entry.get("speaker_name")
            or entry.get("speaker")
            or entry.get("name")
            or entry.get("author")
            or "Speaker 1"
        ).strip() or "Speaker 1"

        raw_start = (
            entry.get("start_time_seconds")
            if entry.get("start_time_seconds") is not None
            else entry.get("start_time")
            if entry.get("start_time") is not None
            else entry.get("start")
            if entry.get("start") is not None
            else entry.get("start_seconds")
            if entry.get("start_seconds") is not None
            else entry.get("timestamp")
        )
        raw_end = (
            entry.get("end_time_seconds")
            if entry.get("end_time_seconds") is not None
            else entry.get("end_time")
            if entry.get("end_time") is not None
            else entry.get("end")
            if entry.get("end") is not None
            else entry.get("end_seconds")
        )

        start_sec = parse_timestamp_to_seconds(raw_start) if raw_start is not None else None
        end_sec = parse_timestamp_to_seconds(raw_end) if raw_end is not None else None
        is_highlighted = bool(entry.get("is_highlighted", False))
        drafts.append((speaker, start_sec, end_sec, text, is_highlighted))

    return _finalize_draft_segments(drafts)


def _parse_txt(content: str) -> list[ParsedSegment]:
    lines = [ln.strip() for ln in content.lstrip("\ufeff").splitlines() if ln.strip()]
    drafts: list[tuple[str, float | None, float | None, str, bool]] = []

    for line in lines:
        ts_sec: float | None = None
        speaker: str | None = None
        text: str = line

        m_bracket = _TS_PREFIX_BRACKET_RE.match(line)
        m_speaker_paren = _TS_SPEAKER_PAREN_RE.match(line)
        m_dash = _TS_DASH_PREFIX_RE.match(line)

        if m_speaker_paren:
            speaker = m_speaker_paren.group(1).strip()
            ts_sec = parse_timestamp_to_seconds(m_speaker_paren.group(2))
            text = m_speaker_paren.group(3).strip()
        elif m_bracket:
            ts_sec = parse_timestamp_to_seconds(m_bracket.group(1))
            speaker, text = _split_speaker_and_text(m_bracket.group(2), default_speaker="Speaker 1")
        elif m_dash:
            ts_sec = parse_timestamp_to_seconds(m_dash.group(1))
            speaker, text = _split_speaker_and_text(m_dash.group(2), default_speaker="Speaker 1")
        else:
            parsed_speaker, parsed_text = _split_speaker_and_text(line, default_speaker="")
            if parsed_speaker:
                speaker = parsed_speaker
                text = parsed_text
            elif drafts:
                # Continuation line for the previous speaker when no new speaker/timestamp is given
                prev_speaker, prev_start, prev_end, prev_text, prev_hi = drafts[-1]
                drafts[-1] = (prev_speaker, prev_start, prev_end, f"{prev_text} {line}", prev_hi)
                continue
            else:
                speaker = "Speaker 1"
                text = line

        if text:
            drafts.append((speaker or "Speaker 1", ts_sec, None, text, False))

    return _finalize_draft_segments(drafts)


def _finalize_draft_segments(
    drafts: list[tuple[str, float | None, float | None, str, bool]],
) -> list[ParsedSegment]:
    if not drafts:
        return []

    segments: list[ParsedSegment] = []
    cursor = 0.0

    for idx, (speaker, start_sec, end_sec, text, is_highlighted) in enumerate(drafts):
        if start_sec is None:
            start_sec = round(cursor, 2)
        else:
            start_sec = round(max(0.0, start_sec), 2)

        est_dur = estimate_duration_seconds(text)
        if end_sec is not None and end_sec > start_sec:
            resolved_end = round(end_sec, 2)
        else:
            # Look ahead to the next explicit timestamp so turn duration reflects real pacing
            next_start: float | None = None
            if idx + 1 < len(drafts) and drafts[idx + 1][1] is not None:
                candidate_next = float(drafts[idx + 1][1])
                if candidate_next > start_sec:
                    next_start = candidate_next

            if next_start is not None and (next_start - start_sec) <= 180.0:
                resolved_end = round(next_start, 2)
            else:
                resolved_end = round(start_sec + est_dur, 2)

        cursor = resolved_end
        segments.append(
            ParsedSegment(
                speaker_name=speaker,
                start_time_seconds=start_sec,
                end_time_seconds=resolved_end,
                text=text,
                is_highlighted=is_highlighted,
            )
        )

    return segments


def parse_transcript(content: str, filename: str | None = None) -> list[ParsedSegment]:
    """Parse .vtt, .srt, .json, or .txt/raw transcript text into timed segments."""
    cleaned = content.strip()
    if not cleaned:
        raise ValueError("Transcript content cannot be empty.")

    fmt = _detect_format(cleaned, filename=filename)
    if fmt == "vtt":
        segments = _parse_vtt(cleaned)
    elif fmt == "srt":
        segments = _parse_srt(cleaned)
    elif fmt == "json":
        segments = _parse_json(cleaned)
    else:
        segments = _parse_txt(cleaned)

    if not segments:
        raise ValueError(f"Could not extract any transcript segments (detected format: {fmt}).")

    return segments


def compute_participant_stats(
    segments: list[ParsedSegment],
    provided_participants: list[dict[str, str | None]] | None = None,
) -> tuple[list[ParticipantStat], int]:
    """Compute per-speaker talk_time_seconds, talk_percentage, and total duration."""
    durations_by_speaker: dict[str, float] = {}
    ordered_names: list[str] = []

    for seg in segments:
        dur = max(0.0, seg.end_time_seconds - seg.start_time_seconds)
        if seg.speaker_name not in durations_by_speaker:
            durations_by_speaker[seg.speaker_name] = 0.0
            ordered_names.append(seg.speaker_name)
        durations_by_speaker[seg.speaker_name] += dur

    provided_lookup: dict[str, dict[str, str | None]] = {}
    if provided_participants:
        for item in provided_participants:
            name = (item.get("name") or "").strip()
            if not name:
                continue
            provided_lookup[name.lower()] = item
            if name not in durations_by_speaker:
                durations_by_speaker[name] = 0.0
                ordered_names.append(name)

    total_talk = sum(durations_by_speaker.values())
    stats: list[ParticipantStat] = []

    for idx, name in enumerate(ordered_names):
        talk_sec = round(durations_by_speaker[name], 1)
        talk_pct = round((talk_sec / total_talk) * 100.0, 1) if total_talk > 0 else 0.0
        meta = provided_lookup.get(name.lower(), {})
        color = (meta.get("avatar_color") or "").strip() or AVATAR_PALETTE[idx % len(AVATAR_PALETTE)]
        stats.append(
            ParticipantStat(
                name=name,
                email=meta.get("email"),
                role=meta.get("role"),
                avatar_color=color,
                talk_time_seconds=talk_sec,
                talk_percentage=talk_pct,
            )
        )

    duration_seconds = int(round(max((seg.end_time_seconds for seg in segments), default=0.0)))
    return stats, duration_seconds
