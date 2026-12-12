from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.models.meeting import Meeting, Participant, Tag, TranscriptSegment
from app.schemas.meeting import GlobalSearchOut, SearchSegmentMatchOut
from app.services.meeting_service import to_list_item

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/search", response_model=GlobalSearchOut)
def global_search(
    q: str = Query(default=""),
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
) -> GlobalSearchOut:
    cleaned = q.strip()
    if not cleaned:
        return GlobalSearchOut(query="", meetings=[], segments=[])

    pattern = f"%{cleaned}%"

    meetings = db.scalars(
        select(Meeting)
        .options(
            selectinload(Meeting.participants),
            selectinload(Meeting.tags),
            selectinload(Meeting.action_items),
            selectinload(Meeting.transcript_segments),
        )
        .where(
            or_(
                Meeting.title.ilike(pattern),
                Meeting.summary_overview.ilike(pattern),
                Meeting.participants.any(Participant.name.ilike(pattern)),
                Meeting.tags.any(Tag.name.ilike(pattern)),
            )
        )
        .order_by(Meeting.meeting_date.desc())
        .limit(limit)
    ).all()

    seg_rows = db.execute(
        select(TranscriptSegment, Meeting.title, Meeting.meeting_date)
        .join(Meeting, TranscriptSegment.meeting_id == Meeting.id)
        .where(
            or_(
                TranscriptSegment.text.ilike(pattern),
                TranscriptSegment.speaker_name.ilike(pattern),
            )
        )
        .order_by(Meeting.meeting_date.desc(), TranscriptSegment.sequence_order.asc())
        .limit(limit)
    ).all()

    segment_matches = [
        SearchSegmentMatchOut(
            segment_id=seg.id,
            meeting_id=seg.meeting_id,
            meeting_title=meeting_title,
            meeting_date=meeting_date,
            speaker_name=seg.speaker_name,
            start_time_seconds=seg.start_time_seconds,
            end_time_seconds=seg.end_time_seconds,
            text=seg.text,
        )
        for seg, meeting_title, meeting_date in seg_rows
    ]

    return GlobalSearchOut(
        query=cleaned,
        meetings=[to_list_item(m) for m in meetings],
        segments=segment_matches,
    )
