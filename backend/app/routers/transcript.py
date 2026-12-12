from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.models.meeting import SegmentAnnotation, TranscriptSegment
from app.schemas.meeting import (
    AnnotationCreate,
    AnnotationOut,
    SegmentHighlightUpdate,
    TranscriptSegmentOut,
)

router = APIRouter(prefix="/api", tags=["transcript"])


@router.patch("/segments/{segment_id}/highlight", response_model=TranscriptSegmentOut)
def update_segment_highlight(
    segment_id: str,
    payload: SegmentHighlightUpdate | None = Body(default=None),
    db: Session = Depends(get_db),
) -> TranscriptSegmentOut:
    segment = db.scalar(
        select(TranscriptSegment)
        .where(TranscriptSegment.id == segment_id)
        .options(selectinload(TranscriptSegment.annotations))
    )
    if segment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Segment '{segment_id}' not found.",
        )

    segment.is_highlighted = payload.is_highlighted if payload is not None else not segment.is_highlighted
    db.commit()
    db.refresh(segment)
    return TranscriptSegmentOut.model_validate(segment)


@router.post(
    "/segments/{segment_id}/annotations",
    response_model=AnnotationOut,
    status_code=status.HTTP_201_CREATED,
)
def create_segment_annotation(
    segment_id: str,
    payload: AnnotationCreate,
    db: Session = Depends(get_db),
) -> AnnotationOut:
    segment = db.scalar(select(TranscriptSegment).where(TranscriptSegment.id == segment_id))
    if segment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Segment '{segment_id}' not found.",
        )

    annotation = SegmentAnnotation(
        meeting_id=segment.meeting_id,
        segment_id=segment.id,
        kind=payload.kind,
        author_name=payload.author_name.strip(),
        content=payload.content.strip(),
    )
    db.add(annotation)
    db.commit()
    db.refresh(annotation)
    return AnnotationOut.model_validate(annotation)


@router.delete("/annotations/{annotation_id}")
def delete_annotation(annotation_id: str, db: Session = Depends(get_db)) -> dict[str, object]:
    annotation = db.scalar(select(SegmentAnnotation).where(SegmentAnnotation.id == annotation_id))
    if annotation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Annotation '{annotation_id}' not found.",
        )
    db.delete(annotation)
    db.commit()
    return {"deleted": True, "id": annotation_id}
