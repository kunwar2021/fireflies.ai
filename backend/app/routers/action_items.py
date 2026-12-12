from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.meeting import ActionItem, Meeting
from app.schemas.meeting import ActionItemCreate, ActionItemOut, ActionItemUpdate

router = APIRouter(prefix="/api", tags=["action_items"])


@router.post(
    "/meetings/{meeting_id}/action-items",
    response_model=ActionItemOut,
    status_code=status.HTTP_201_CREATED,
)
def create_action_item(
    meeting_id: str,
    payload: ActionItemCreate,
    db: Session = Depends(get_db),
) -> ActionItemOut:
    meeting = db.scalar(select(Meeting).where(Meeting.id == meeting_id))
    if meeting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Meeting '{meeting_id}' not found.",
        )

    item = ActionItem(
        meeting_id=meeting_id,
        assignee_name=payload.assignee_name.strip() if payload.assignee_name else None,
        description=payload.description.strip(),
        due_date=payload.due_date.strip() if payload.due_date else None,
        priority=payload.priority,
        source_timestamp_seconds=payload.source_timestamp_seconds,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return ActionItemOut.model_validate(item)


@router.patch("/action-items/{item_id}", response_model=ActionItemOut)
def update_action_item(
    item_id: str,
    payload: ActionItemUpdate,
    db: Session = Depends(get_db),
) -> ActionItemOut:
    item = db.scalar(select(ActionItem).where(ActionItem.id == item_id))
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Action item '{item_id}' not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip() or None if field in ("assignee_name", "due_date") else value.strip()
        setattr(item, field, value)

    db.commit()
    db.refresh(item)
    return ActionItemOut.model_validate(item)


@router.delete("/action-items/{item_id}")
def delete_action_item(item_id: str, db: Session = Depends(get_db)) -> dict[str, object]:
    item = db.scalar(select(ActionItem).where(ActionItem.id == item_id))
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Action item '{item_id}' not found.",
        )
    db.delete(item)
    db.commit()
    return {"deleted": True, "id": item_id}
