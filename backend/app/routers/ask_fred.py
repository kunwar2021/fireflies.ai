from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.meeting import AskFredMessage
from app.schemas.meeting import AskFredMessageOut, AskFredRequest
from app.services.ask_fred_service import generate_ask_fred_reply
from app.services.meeting_service import load_meeting_or_404

router = APIRouter(prefix="/api", tags=["ask_fred"])


@router.get("/meetings/{meeting_id}/ask", response_model=list[AskFredMessageOut])
def get_ask_fred_history(
    meeting_id: str,
    db: Session = Depends(get_db),
) -> list[AskFredMessageOut]:
    meeting = load_meeting_or_404(db, meeting_id)
    return [AskFredMessageOut.model_validate(msg) for msg in meeting.ask_fred_messages]


@router.post("/meetings/{meeting_id}/ask", response_model=AskFredMessageOut)
def ask_fred(
    meeting_id: str,
    payload: AskFredRequest,
    db: Session = Depends(get_db),
) -> AskFredMessageOut:
    meeting = load_meeting_or_404(db, meeting_id)
    question = payload.question.strip()

    user_msg = AskFredMessage(
        meeting_id=meeting.id,
        role="user",
        content=question,
        citations=[],
    )
    db.add(user_msg)
    db.flush()

    answer_text, citations = generate_ask_fred_reply(meeting, question)
    assistant_msg = AskFredMessage(
        meeting_id=meeting.id,
        role="assistant",
        content=answer_text,
        citations=citations,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return AskFredMessageOut.model_validate(assistant_msg)
