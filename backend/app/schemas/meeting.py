from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field


def _ensure_utc(value: datetime) -> datetime:
    # SQLite drops tzinfo on stored DateTime columns; attach UTC before JSON serialization.
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


UTCDatetime = Annotated[datetime, AfterValidator(_ensure_utc)]


class TagOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    color: str


class TagWithCountOut(TagOut):
    meeting_count: int = 0


class ParticipantInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    role: str | None = Field(default=None, max_length=100)
    avatar_color: str | None = Field(default=None, max_length=20)


class ParticipantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    name: str
    email: str | None = None
    role: str | None = None
    avatar_color: str
    talk_time_seconds: float
    talk_percentage: float


class AnnotationCreate(BaseModel):
    kind: Literal["comment", "soundbite"] = "comment"
    author_name: str = Field(default="You", min_length=1, max_length=150)
    content: str = Field(..., min_length=1)


class AnnotationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    segment_id: str
    kind: str
    author_name: str
    content: str
    created_at: UTCDatetime


class SegmentHighlightUpdate(BaseModel):
    is_highlighted: bool


class TranscriptSegmentInput(BaseModel):
    speaker_name: str = Field(..., min_length=1, max_length=150)
    start_time_seconds: float = Field(..., ge=0.0)
    end_time_seconds: float = Field(..., ge=0.0)
    text: str = Field(..., min_length=1)
    is_highlighted: bool = False


class TranscriptSegmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    participant_id: str | None = None
    speaker_name: str
    start_time_seconds: float
    end_time_seconds: float
    text: str
    sequence_order: int
    is_highlighted: bool
    annotations: list[AnnotationOut] = Field(default_factory=list)


class ChapterOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    title: str
    summary: str
    start_time_seconds: float
    end_time_seconds: float
    sequence_order: int


class ActionItemCreate(BaseModel):
    assignee_name: str | None = Field(default=None, max_length=150)
    description: str = Field(..., min_length=1)
    due_date: str | None = Field(default=None, max_length=50)
    priority: Literal["low", "medium", "high"] = "medium"
    source_timestamp_seconds: float | None = Field(default=None, ge=0.0)


class ActionItemUpdate(BaseModel):
    assignee_name: str | None = Field(default=None, max_length=150)
    description: str | None = Field(default=None, min_length=1)
    due_date: str | None = Field(default=None, max_length=50)
    priority: Literal["low", "medium", "high"] | None = None
    is_completed: bool | None = None
    source_timestamp_seconds: float | None = Field(default=None, ge=0.0)


class ActionItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    assignee_name: str | None = None
    description: str
    due_date: str | None = None
    priority: str
    is_completed: bool
    source_timestamp_seconds: float | None = None
    created_at: UTCDatetime


class CitationOut(BaseModel):
    timestamp_seconds: float
    timestamp_label: str
    speaker_name: str = ""
    excerpt: str = ""
    segment_id: str | None = None


class AskFredRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)


class AskFredMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    role: str
    content: str
    citations: list[CitationOut] = Field(default_factory=list)
    created_at: UTCDatetime


class MeetingCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    meeting_date: datetime | None = None
    channel: str = Field(default="My Meetings", min_length=1, max_length=100)
    duration_seconds: int | None = Field(default=None, ge=0)
    participants: list[ParticipantInput] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    transcript_text: str | None = None
    segments: list[TranscriptSegmentInput] = Field(default_factory=list)
    summary_overview: str | None = None
    summary_bullets: list[str] | None = None
    sentiment: Literal["positive", "neutral", "mixed", "concerned"] | None = None
    action_items: list[ActionItemCreate] = Field(default_factory=list)


class MeetingUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    channel: str | None = Field(default=None, min_length=1, max_length=100)
    meeting_date: datetime | None = None
    tags: list[str] | None = None
    participants: list[ParticipantInput] | None = None
    summary_overview: str | None = None


class MeetingListItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    meeting_date: UTCDatetime
    duration_seconds: int
    channel: str
    source_type: str
    summary_overview: str
    sentiment: str
    created_at: UTCDatetime
    updated_at: UTCDatetime
    participants: list[ParticipantOut] = Field(default_factory=list)
    tags: list[TagOut] = Field(default_factory=list)
    speaker_count: int = 0
    action_items_count: int = 0
    pending_action_items_count: int = 0
    segment_count: int = 0


class MeetingDetailOut(MeetingListItemOut):
    summary_bullets: list[str] = Field(default_factory=list)
    transcript_segments: list[TranscriptSegmentOut] = Field(default_factory=list)
    chapters: list[ChapterOut] = Field(default_factory=list)
    action_items: list[ActionItemOut] = Field(default_factory=list)
    ask_fred_messages: list[AskFredMessageOut] = Field(default_factory=list)


class SearchSegmentMatchOut(BaseModel):
    segment_id: str
    meeting_id: str
    meeting_title: str
    meeting_date: UTCDatetime
    speaker_name: str
    start_time_seconds: float
    end_time_seconds: float
    text: str


class GlobalSearchOut(BaseModel):
    query: str
    meetings: list[MeetingListItemOut] = Field(default_factory=list)
    segments: list[SearchSegmentMatchOut] = Field(default_factory=list)
