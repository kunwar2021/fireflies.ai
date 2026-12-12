import json
import re
from datetime import datetime, timezone
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.meeting import (
    ActionItem,
    Chapter,
    Meeting,
    Participant,
    Tag,
    TranscriptSegment,
)
from app.schemas.meeting import (
    ActionItemCreate,
    MeetingDetailOut,
    MeetingListItemOut,
    ParticipantInput,
)
from app.services.summary_generator import (
    GeneratedMeetingInsights,
    generate_meeting_insights,
)
from app.services.transcript_parser import (
    AVATAR_PALETTE,
    ParsedSegment,
    compute_participant_stats,
    format_timestamp,
)

_TAG_COLORS = [
    "#6366f1",
    "#0ea5e9",
    "#10b981",
    "#f59e0b",
    "#ec4899",
    "#8b5cf6",
    "#14b8a6",
    "#f97316",
]


def _tag_color_for_name(name: str) -> str:
    idx = sum(ord(ch) for ch in name.lower()) % len(_TAG_COLORS)
    return _TAG_COLORS[idx]


def get_or_create_tags(db: Session, tag_names: list[str]) -> list[Tag]:
    cleaned: list[str] = []
    seen_lower: set[str] = set()
    for raw in tag_names:
        name = raw.strip()
        if not name or name.lower() in seen_lower:
            continue
        seen_lower.add(name.lower())
        cleaned.append(name)

    if not cleaned:
        return []

    existing_tags = db.scalars(select(Tag)).all()
    by_lower = {t.name.lower(): t for t in existing_tags}

    result: list[Tag] = []
    for name in cleaned:
        tag = by_lower.get(name.lower())
        if tag is None:
            tag = Tag(name=name, color=_tag_color_for_name(name))
            db.add(tag)
            db.flush()
            by_lower[name.lower()] = tag
        result.append(tag)
    return result


def meeting_detail_options():
    return (
        selectinload(Meeting.participants),
        selectinload(Meeting.tags),
        selectinload(Meeting.transcript_segments).selectinload(TranscriptSegment.annotations),
        selectinload(Meeting.chapters),
        selectinload(Meeting.action_items),
        selectinload(Meeting.ask_fred_messages),
    )


def load_meeting_or_404(db: Session, meeting_id: str) -> Meeting:
    stmt = (
        select(Meeting)
        .where(Meeting.id == meeting_id)
        .options(*meeting_detail_options())
    )
    meeting = db.scalar(stmt)
    if meeting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Meeting '{meeting_id}' not found.",
        )
    return meeting


def to_list_item(meeting: Meeting) -> MeetingListItemOut:
    total_actions = len(meeting.action_items)
    pending_actions = sum(1 for item in meeting.action_items if not item.is_completed)
    return MeetingListItemOut(
        id=meeting.id,
        title=meeting.title,
        meeting_date=meeting.meeting_date,
        duration_seconds=meeting.duration_seconds,
        channel=meeting.channel,
        source_type=meeting.source_type,
        summary_overview=meeting.summary_overview,
        sentiment=meeting.sentiment,
        created_at=meeting.created_at,
        updated_at=meeting.updated_at,
        participants=meeting.participants,
        tags=meeting.tags,
        speaker_count=len(meeting.participants),
        action_items_count=total_actions,
        pending_action_items_count=pending_actions,
        segment_count=len(meeting.transcript_segments),
    )


def to_detail(meeting: Meeting) -> MeetingDetailOut:
    base = to_list_item(meeting)
    return MeetingDetailOut(
        **base.model_dump(),
        summary_bullets=list(meeting.summary_bullets or []),
        transcript_segments=meeting.transcript_segments,
        chapters=meeting.chapters,
        action_items=meeting.action_items,
        ask_fred_messages=meeting.ask_fred_messages,
    )


def build_meeting_record(
    db: Session,
    *,
    title: str,
    meeting_date: datetime | None,
    channel: str,
    source_type: str,
    segments: list[ParsedSegment],
    provided_participants: list[ParticipantInput] | None = None,
    tag_names: list[str] | None = None,
    explicit_duration_seconds: int | None = None,
    explicit_summary_overview: str | None = None,
    explicit_summary_bullets: list[str] | None = None,
    explicit_sentiment: str | None = None,
    explicit_action_items: list[ActionItemCreate] | None = None,
    precomputed_insights: GeneratedMeetingInsights | None = None,
) -> Meeting:
    participant_dicts = [
        {"name": p.name, "email": p.email, "role": p.role, "avatar_color": p.avatar_color}
        for p in (provided_participants or [])
    ]
    participant_stats, computed_duration = compute_participant_stats(segments, participant_dicts)
    duration_seconds = (
        explicit_duration_seconds if explicit_duration_seconds is not None and not segments else computed_duration
    )

    insights = precomputed_insights
    if insights is None:
        insights = generate_meeting_insights(title, segments, duration_seconds)

    meeting = Meeting(
        title=title.strip(),
        meeting_date=meeting_date or datetime.now(timezone.utc),
        duration_seconds=duration_seconds,
        channel=channel.strip() or "My Meetings",
        source_type=source_type,
        summary_overview=(explicit_summary_overview if explicit_summary_overview is not None else insights.summary_overview),
        summary_bullets=(explicit_summary_bullets if explicit_summary_bullets is not None else insights.summary_bullets),
        sentiment=(explicit_sentiment or insights.sentiment),
    )
    meeting.tags = get_or_create_tags(db, tag_names or [])
    db.add(meeting)
    db.flush()

    participants_by_lower: dict[str, Participant] = {}
    for idx, stat in enumerate(participant_stats):
        participant = Participant(
            meeting_id=meeting.id,
            name=stat.name,
            email=stat.email,
            role=stat.role,
            avatar_color=stat.avatar_color or AVATAR_PALETTE[idx % len(AVATAR_PALETTE)],
            talk_time_seconds=stat.talk_time_seconds,
            talk_percentage=stat.talk_percentage,
        )
        db.add(participant)
        db.flush()
        participants_by_lower[stat.name.lower()] = participant

    for idx, seg in enumerate(segments, start=1):
        speaker_obj = participants_by_lower.get(seg.speaker_name.lower())
        db.add(
            TranscriptSegment(
                meeting_id=meeting.id,
                participant_id=speaker_obj.id if speaker_obj else None,
                speaker_name=seg.speaker_name,
                start_time_seconds=seg.start_time_seconds,
                end_time_seconds=seg.end_time_seconds,
                text=seg.text,
                sequence_order=idx,
                is_highlighted=seg.is_highlighted,
            )
        )

    for idx, ch in enumerate(insights.chapters, start=1):
        db.add(
            Chapter(
                meeting_id=meeting.id,
                title=ch.title,
                summary=ch.summary,
                start_time_seconds=ch.start_time_seconds,
                end_time_seconds=ch.end_time_seconds,
                sequence_order=idx,
            )
        )

    if explicit_action_items:
        for item in explicit_action_items:
            db.add(
                ActionItem(
                    meeting_id=meeting.id,
                    assignee_name=item.assignee_name,
                    description=item.description,
                    due_date=item.due_date,
                    priority=item.priority,
                    source_timestamp_seconds=item.source_timestamp_seconds,
                )
            )
    else:
        for item in insights.action_items:
            db.add(
                ActionItem(
                    meeting_id=meeting.id,
                    assignee_name=item.assignee_name,
                    description=item.description,
                    due_date=item.due_date,
                    priority=item.priority,
                    source_timestamp_seconds=item.source_timestamp_seconds,
                )
            )

    db.commit()
    return load_meeting_or_404(db, meeting.id)


def sync_meeting_participants(db: Session, meeting: Meeting, updated_inputs: list[ParticipantInput]) -> None:
    """Update meeting participants while preserving calculated talk-time stats for existing speakers."""
    existing_by_lower = {p.name.lower(): p for p in meeting.participants}
    desired_names: set[str] = set()

    for idx, item in enumerate(updated_inputs):
        clean_name = item.name.strip()
        if not clean_name:
            continue
        key = clean_name.lower()
        desired_names.add(key)

        existing = existing_by_lower.get(key)
        if existing:
            existing.name = clean_name
            existing.email = item.email
            existing.role = item.role
            if item.avatar_color:
                existing.avatar_color = item.avatar_color
        else:
            new_participant = Participant(
                meeting_id=meeting.id,
                name=clean_name,
                email=item.email,
                role=item.role,
                avatar_color=item.avatar_color or AVATAR_PALETTE[(len(meeting.participants) + idx) % len(AVATAR_PALETTE)],
                talk_time_seconds=0.0,
                talk_percentage=0.0,
            )
            db.add(new_participant)
            db.flush()
            # Link any existing transcript segments matching this speaker name
            for seg in meeting.transcript_segments:
                if seg.speaker_name.lower() == key:
                    seg.participant_id = new_participant.id

    for key, participant in list(existing_by_lower.items()):
        if key not in desired_names:
            db.delete(participant)

    db.flush()


def safe_export_filename(title: str, ext: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", title.strip().lower()).strip("-") or "meeting"
    return f"{slug[:60]}.{ext}"


def format_meeting_export(meeting: Meeting, fmt: Literal["md", "txt", "json"]) -> tuple[str, str, str]:
    detail = to_detail(meeting)
    if fmt == "json":
        payload = detail.model_dump(mode="json")
        return json.dumps(payload, indent=2), "application/json; charset=utf-8", safe_export_filename(meeting.title, "json")

    date_str = meeting.meeting_date.strftime("%Y-%m-%d %H:%M UTC")
    duration_str = format_timestamp(meeting.duration_seconds)

    if fmt == "md":
        lines = [
            f"# {meeting.title}",
            "",
            f"- **Date:** {date_str}",
            f"- **Duration:** {duration_str}",
            f"- **Channel:** {meeting.channel}",
            f"- **Sentiment:** {meeting.sentiment}",
            f"- **Tags:** {', '.join(t.name for t in meeting.tags) or 'None'}",
            "",
            "## Participants & Talk Time",
            "",
        ]
        for p in meeting.participants:
            role_part = f" ({p.role})" if p.role else ""
            lines.append(
                f"- **{p.name}**{role_part}: {format_timestamp(p.talk_time_seconds)} ({p.talk_percentage:.1f}%)"
            )

        lines.extend(["", "## AI Summary", "", meeting.summary_overview, ""])
        if meeting.summary_bullets:
            lines.append("### Key Takeaways")
            lines.append("")
            for bullet in meeting.summary_bullets:
                lines.append(f"- {bullet}")
            lines.append("")

        if meeting.chapters:
            lines.extend(["## Chapters", ""])
            for ch in meeting.chapters:
                lines.append(
                    f"- **[{format_timestamp(ch.start_time_seconds)} - {format_timestamp(ch.end_time_seconds)}] {ch.title}** — {ch.summary}"
                )
            lines.append("")

        if meeting.action_items:
            lines.extend(["## Action Items", ""])
            for item in meeting.action_items:
                box = "x" if item.is_completed else " "
                owner = f" (@{item.assignee_name})" if item.assignee_name else ""
                due = f" [Due: {item.due_date}]" if item.due_date else ""
                ts = f" [{format_timestamp(item.source_timestamp_seconds)}]" if item.source_timestamp_seconds is not None else ""
                lines.append(f"- [{box}] {item.description}{owner}{due}{ts} *(Priority: {item.priority})*")
            lines.append("")

        lines.extend(["## Transcript", ""])
        for seg in meeting.transcript_segments:
            lines.append(f"**[{format_timestamp(seg.start_time_seconds)}] {seg.speaker_name}:** {seg.text}")
            lines.append("")

        return "\n".join(lines).strip() + "\n", "text/markdown; charset=utf-8", safe_export_filename(meeting.title, "md")

    # Plain text export
    lines = [
        meeting.title.upper(),
        "=" * len(meeting.title),
        f"Date: {date_str} | Duration: {duration_str} | Channel: {meeting.channel} | Sentiment: {meeting.sentiment}",
        f"Tags: {', '.join(t.name for t in meeting.tags) or 'None'}",
        "",
        "PARTICIPANTS",
        "------------",
    ]
    for p in meeting.participants:
        lines.append(f"- {p.name}: {format_timestamp(p.talk_time_seconds)} ({p.talk_percentage:.1f}%)")

    lines.extend(["", "SUMMARY", "-------", meeting.summary_overview, ""])
    if meeting.summary_bullets:
        for bullet in meeting.summary_bullets:
            lines.append(f"* {bullet}")
        lines.append("")

    if meeting.action_items:
        lines.extend(["ACTION ITEMS", "------------"])
        for item in meeting.action_items:
            status_tag = "[DONE]" if item.is_completed else "[OPEN]"
            owner = f" ({item.assignee_name})" if item.assignee_name else ""
            lines.append(f"{status_tag} {item.description}{owner}")
        lines.append("")

    lines.extend(["TRANSCRIPT", "----------"])
    for seg in meeting.transcript_segments:
        lines.append(f"[{format_timestamp(seg.start_time_seconds)}] {seg.speaker_name}: {seg.text}")

    return "\n".join(lines).strip() + "\n", "text/plain; charset=utf-8", safe_export_filename(meeting.title, "txt")
