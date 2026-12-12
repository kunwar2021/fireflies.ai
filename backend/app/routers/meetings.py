import json
from datetime import datetime, time, timezone
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.models.meeting import Meeting, Participant, Tag, TranscriptSegment, meeting_tags
from app.schemas.meeting import (
    MeetingCreate,
    MeetingDetailOut,
    MeetingListItemOut,
    MeetingUpdate,
    ParticipantInput,
    TagWithCountOut,
)
from app.services.meeting_service import (
    build_meeting_record,
    format_meeting_export,
    get_or_create_tags,
    load_meeting_or_404,
    sync_meeting_participants,
    to_detail,
    to_list_item,
)
from app.services.transcript_parser import ParsedSegment, parse_transcript

router = APIRouter(prefix="/api", tags=["meetings"])


def _parse_iso_datetime(raw: str, *, end_of_day: bool = False) -> datetime:
    cleaned = raw.strip()
    try:
        if len(cleaned) == 10:
            parsed_date = datetime.strptime(cleaned, "%Y-%m-%d").date()
            dt = datetime.combine(parsed_date, time.max if end_of_day else time.min)
            return dt.replace(tzinfo=timezone.utc)
        dt = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid date format: {raw!r}. Use ISO YYYY-MM-DD.",
        ) from exc


def _parse_string_list_form(raw: str | None) -> list[str]:
    if not raw or not raw.strip():
        return []
    stripped = raw.strip()
    if stripped.startswith("["):
        try:
            loaded = json.loads(stripped)
            if isinstance(loaded, list):
                return [str(item).strip() for item in loaded if str(item).strip()]
        except json.JSONDecodeError:
            pass
    return [part.strip() for part in stripped.split(",") if part.strip()]


def _parse_participants_form(raw: str | None) -> list[ParticipantInput]:
    if not raw or not raw.strip():
        return []
    stripped = raw.strip()
    if stripped.startswith("["):
        try:
            loaded = json.loads(stripped)
            if isinstance(loaded, list):
                result: list[ParticipantInput] = []
                for item in loaded:
                    if isinstance(item, str) and item.strip():
                        result.append(ParticipantInput(name=item.strip()))
                    elif isinstance(item, dict) and str(item.get("name", "")).strip():
                        result.append(ParticipantInput(**item))
                return result
        except (json.JSONDecodeError, ValueError):
            pass
    return [ParticipantInput(name=part.strip()) for part in stripped.split(",") if part.strip()]


@router.get("/meetings", response_model=list[MeetingListItemOut])
def list_meetings(
    q: str | None = Query(default=None),
    channel: str | None = Query(default=None),
    participant: str | None = Query(default=None),
    tag: str | None = Query(default=None),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    sort: Literal["recent", "oldest", "duration"] = Query(default="recent"),
    db: Session = Depends(get_db),
) -> list[MeetingListItemOut]:
    stmt = select(Meeting).options(
        selectinload(Meeting.participants),
        selectinload(Meeting.tags),
        selectinload(Meeting.action_items),
        selectinload(Meeting.transcript_segments),
    )

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Meeting.title.ilike(pattern),
                Meeting.summary_overview.ilike(pattern),
                Meeting.participants.any(Participant.name.ilike(pattern)),
                Meeting.transcript_segments.any(TranscriptSegment.text.ilike(pattern)),
            )
        )

    if channel and channel.strip() and channel.strip().lower() not in ("all", "all meetings"):
        stmt = stmt.where(func.lower(Meeting.channel) == channel.strip().lower())

    if participant and participant.strip():
        part_pattern = f"%{participant.strip()}%"
        stmt = stmt.where(Meeting.participants.any(Participant.name.ilike(part_pattern)))

    if tag and tag.strip():
        stmt = stmt.where(Meeting.tags.any(func.lower(Tag.name) == tag.strip().lower()))

    if date_from and date_from.strip():
        stmt = stmt.where(Meeting.meeting_date >= _parse_iso_datetime(date_from))

    if date_to and date_to.strip():
        stmt = stmt.where(Meeting.meeting_date <= _parse_iso_datetime(date_to, end_of_day=True))

    if sort == "oldest":
        stmt = stmt.order_by(Meeting.meeting_date.asc(), Meeting.created_at.asc())
    elif sort == "duration":
        stmt = stmt.order_by(Meeting.duration_seconds.desc(), Meeting.meeting_date.desc())
    else:
        stmt = stmt.order_by(Meeting.meeting_date.desc(), Meeting.created_at.desc())

    meetings = db.scalars(stmt).all()
    return [to_list_item(m) for m in meetings]


@router.post("/meetings", response_model=MeetingDetailOut, status_code=status.HTTP_201_CREATED)
def create_meeting(
    payload: MeetingCreate,
    db: Session = Depends(get_db),
) -> MeetingDetailOut:
    parsed_segments: list[ParsedSegment] = []
    if payload.segments:
        parsed_segments = [
            ParsedSegment(
                speaker_name=seg.speaker_name.strip(),
                start_time_seconds=seg.start_time_seconds,
                end_time_seconds=max(seg.end_time_seconds, seg.start_time_seconds + 1.0),
                text=seg.text.strip(),
                is_highlighted=seg.is_highlighted,
            )
            for seg in payload.segments
        ]
    elif payload.transcript_text and payload.transcript_text.strip():
        try:
            parsed_segments = parse_transcript(payload.transcript_text)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    meeting = build_meeting_record(
        db,
        title=payload.title,
        meeting_date=payload.meeting_date,
        channel=payload.channel,
        source_type="manual",
        segments=parsed_segments,
        provided_participants=payload.participants,
        tag_names=payload.tags,
        explicit_duration_seconds=payload.duration_seconds,
        explicit_summary_overview=payload.summary_overview,
        explicit_summary_bullets=payload.summary_bullets,
        explicit_sentiment=payload.sentiment,
        explicit_action_items=payload.action_items,
    )
    return to_detail(meeting)


@router.post("/meetings/upload", response_model=MeetingDetailOut, status_code=status.HTTP_201_CREATED)
async def upload_meeting(
    file: UploadFile | None = File(default=None),
    transcript_text: str | None = Form(default=None),
    title: str | None = Form(default=None),
    channel: str = Form(default="Uploads"),
    tags: str | None = Form(default=None),
    participants: str | None = Form(default=None),
    meeting_date: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> MeetingDetailOut:
    filename: str | None = None
    raw_content = (transcript_text or "").strip()

    if file is not None and file.filename:
        filename = file.filename
        suffix = f".{filename.rsplit('.', 1)[1].lower()}" if "." in filename else ""
        if suffix not in {".txt", ".vtt", ".srt", ".json"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported file type. Upload a .txt, .vtt, .srt, or .json transcript.",
            )

        raw_bytes = await file.read()
        if len(raw_bytes) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Transcript file exceeds the 5 MB limit.",
            )
        if b"\x00" in raw_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File must be valid UTF-8 text (.txt, .vtt, .srt, or .json).",
            )
        try:
            decoded = raw_bytes.decode("utf-8").strip()
        except UnicodeDecodeError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File must be valid UTF-8 text (.txt, .vtt, .srt, or .json).",
            ) from exc
        if decoded:
            raw_content = decoded

    if not raw_content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either a non-empty transcript file or transcript_text.",
        )

    try:
        segments = parse_transcript(raw_content, filename=filename)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    resolved_title = (title or "").strip()
    if not resolved_title:
        if filename:
            resolved_title = Path(filename).stem.replace("-", " ").replace("_", " ").strip().title()
        if not resolved_title:
            resolved_title = "Uploaded Meeting"

    parsed_date = _parse_iso_datetime(meeting_date) if meeting_date and meeting_date.strip() else None
    source_type = "upload" if file is not None else "paste"

    meeting = build_meeting_record(
        db,
        title=resolved_title,
        meeting_date=parsed_date,
        channel=channel,
        source_type=source_type,
        segments=segments,
        provided_participants=_parse_participants_form(participants),
        tag_names=_parse_string_list_form(tags),
    )
    return to_detail(meeting)


@router.get("/meetings/{meeting_id}", response_model=MeetingDetailOut)
def get_meeting(meeting_id: str, db: Session = Depends(get_db)) -> MeetingDetailOut:
    meeting = load_meeting_or_404(db, meeting_id)
    return to_detail(meeting)


@router.patch("/meetings/{meeting_id}", response_model=MeetingDetailOut)
def update_meeting(
    meeting_id: str,
    payload: MeetingUpdate,
    db: Session = Depends(get_db),
) -> MeetingDetailOut:
    meeting = load_meeting_or_404(db, meeting_id)

    if payload.title is not None:
        old_title = meeting.title
        new_title = payload.title.strip()
        meeting.title = new_title
        if (
            payload.summary_overview is None
            and old_title
            and old_title != new_title
            and meeting.summary_overview
        ):
            meeting.summary_overview = (
                meeting.summary_overview.replace(f"'{old_title}'", f"'{new_title}'")
                .replace(f'"{old_title}"', f'"{new_title}"')
                .replace(old_title, new_title)
            )
    if payload.channel is not None:
        meeting.channel = payload.channel.strip()
    if payload.meeting_date is not None:
        meeting.meeting_date = payload.meeting_date
    if payload.summary_overview is not None:
        meeting.summary_overview = payload.summary_overview.strip()
    if payload.tags is not None:
        meeting.tags = get_or_create_tags(db, payload.tags)
    if payload.participants is not None:
        sync_meeting_participants(db, meeting, payload.participants)

    meeting.updated_at = datetime.now(timezone.utc)
    db.commit()
    return to_detail(load_meeting_or_404(db, meeting_id))


@router.delete("/meetings/{meeting_id}")
def delete_meeting(meeting_id: str, db: Session = Depends(get_db)) -> dict[str, object]:
    meeting = load_meeting_or_404(db, meeting_id)
    db.delete(meeting)
    db.commit()
    return {"deleted": True, "id": meeting_id}


@router.get("/meetings/{meeting_id}/export")
def export_meeting(
    meeting_id: str,
    format: Literal["md", "txt", "json"] = Query(default="md"),
    db: Session = Depends(get_db),
) -> Response:
    meeting = load_meeting_or_404(db, meeting_id)
    content, media_type, filename = format_meeting_export(meeting, format)
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/tags", response_model=list[TagWithCountOut])
def list_tags(db: Session = Depends(get_db)) -> list[TagWithCountOut]:
    rows = db.execute(
        select(Tag, func.count(meeting_tags.c.meeting_id).label("meeting_count"))
        .outerjoin(meeting_tags, Tag.id == meeting_tags.c.tag_id)
        .group_by(Tag.id)
        .order_by(func.count(meeting_tags.c.meeting_id).desc(), Tag.name.asc())
    ).all()
    return [
        TagWithCountOut(
            id=tag.id,
            name=tag.name,
            color=tag.color,
            meeting_count=int(count),
        )
        for tag, count in rows
    ]
