export type Sentiment = "positive" | "neutral" | "mixed" | "concerned";
export type Priority = "low" | "medium" | "high";
export type AnnotationKind = "comment" | "soundbite";
export type MeetingSort = "recent" | "oldest" | "duration";
export type ExportFormat = "md" | "txt" | "json";
export type PlaybackSpeed = 1 | 1.25 | 1.5 | 2;

export interface HealthResponse {
  status: string;
  database: string;
  ai_mode: string;
}

export interface TagOut {
  id: string;
  name: string;
  color: string;
}

export interface TagWithCountOut extends TagOut {
  meeting_count: number;
}

export interface ParticipantInput {
  name: string;
  email?: string | null;
  role?: string | null;
  avatar_color?: string | null;
}

export interface ParticipantOut {
  id: string;
  meeting_id: string;
  name: string;
  email: string | null;
  role: string | null;
  avatar_color: string;
  talk_time_seconds: number;
  talk_percentage: number;
}

export interface AnnotationCreate {
  kind: AnnotationKind;
  author_name?: string;
  content: string;
}

export interface AnnotationOut {
  id: string;
  meeting_id: string;
  segment_id: string;
  kind: AnnotationKind | string;
  author_name: string;
  content: string;
  created_at: string;
}

export interface TranscriptSegmentInput {
  speaker_name: string;
  start_time_seconds: number;
  end_time_seconds: number;
  text: string;
  is_highlighted?: boolean;
}

export interface TranscriptSegmentOut {
  id: string;
  meeting_id: string;
  participant_id: string | null;
  speaker_name: string;
  start_time_seconds: number;
  end_time_seconds: number;
  text: string;
  sequence_order: number;
  is_highlighted: boolean;
  annotations: AnnotationOut[];
}

export interface ChapterOut {
  id: string;
  meeting_id: string;
  title: string;
  summary: string;
  start_time_seconds: number;
  end_time_seconds: number;
  sequence_order: number;
}

export interface ActionItemCreate {
  assignee_name?: string | null;
  description: string;
  due_date?: string | null;
  priority?: Priority;
  source_timestamp_seconds?: number | null;
}

export interface ActionItemUpdate {
  assignee_name?: string | null;
  description?: string | null;
  due_date?: string | null;
  priority?: Priority | null;
  is_completed?: boolean | null;
  source_timestamp_seconds?: number | null;
}

export interface ActionItemOut {
  id: string;
  meeting_id: string;
  assignee_name: string | null;
  description: string;
  due_date: string | null;
  priority: Priority | string;
  is_completed: boolean;
  source_timestamp_seconds: number | null;
  created_at: string;
}

export interface CitationOut {
  timestamp_seconds: number;
  timestamp_label: string;
  speaker_name: string;
  excerpt: string;
  segment_id: string | null;
}

export interface AskFredMessageOut {
  id: string;
  meeting_id: string;
  role: "user" | "assistant" | string;
  content: string;
  citations: CitationOut[];
  created_at: string;
}

export interface MeetingCreate {
  title: string;
  meeting_date?: string | null;
  channel?: string;
  duration_seconds?: number | null;
  participants?: ParticipantInput[];
  tags?: string[];
  transcript_text?: string | null;
  segments?: TranscriptSegmentInput[];
  summary_overview?: string | null;
  summary_bullets?: string[] | null;
  sentiment?: Sentiment | null;
  action_items?: ActionItemCreate[];
}

export interface MeetingUpdate {
  title?: string | null;
  channel?: string | null;
  meeting_date?: string | null;
  tags?: string[] | null;
  participants?: ParticipantInput[] | null;
  summary_overview?: string | null;
}

export interface MeetingListItemOut {
  id: string;
  title: string;
  meeting_date: string;
  duration_seconds: number;
  channel: string;
  source_type: string;
  summary_overview: string;
  sentiment: string;
  created_at: string;
  updated_at: string;
  participants: ParticipantOut[];
  tags: TagOut[];
  speaker_count: number;
  action_items_count: number;
  pending_action_items_count: number;
  segment_count: number;
}

export interface MeetingDetailOut extends MeetingListItemOut {
  summary_bullets: string[];
  transcript_segments: TranscriptSegmentOut[];
  chapters: ChapterOut[];
  action_items: ActionItemOut[];
  ask_fred_messages: AskFredMessageOut[];
}

export interface SearchSegmentMatchOut {
  segment_id: string;
  meeting_id: string;
  meeting_title: string;
  meeting_date: string;
  speaker_name: string;
  start_time_seconds: number;
  end_time_seconds: number;
  text: string;
}

export interface GlobalSearchOut {
  query: string;
  meetings: MeetingListItemOut[];
  segments: SearchSegmentMatchOut[];
}
