import type {
  ActionItemCreate,
  ActionItemOut,
  ActionItemUpdate,
  AnnotationCreate,
  AnnotationOut,
  AskFredMessageOut,
  ExportFormat,
  GlobalSearchOut,
  HealthResponse,
  MeetingCreate,
  MeetingDetailOut,
  MeetingListItemOut,
  MeetingSort,
  MeetingUpdate,
  TagWithCountOut,
  TranscriptSegmentOut,
} from "./types";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const TRANSIENT_STATUSES = new Set([502, 503, 504]);

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  method: string
): Promise<Response> {
  const maxAttempts = method === "GET" ? 3 : 1;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(url, options);
      if (
        attempt < maxAttempts &&
        TRANSIENT_STATUSES.has(res.status)
      ) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 900));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 900));
        continue;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Network error while reaching backend");
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;

  const headers = new Headers(init?.headers);
  if (!isFormData && !headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }

  const method = (init?.method || "GET").toUpperCase();
  const res = await fetchWithRetry(
    `${API_BASE}${path}`,
    {
      ...init,
      headers,
      cache: "no-store",
    },
    method
  );

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: string | Array<{ msg?: string }> };
      if (typeof data.detail === "string") {
        detail = data.detail;
      } else if (Array.isArray(data.detail) && data.detail[0]?.msg) {
        detail = data.detail[0].msg;
      }
    } catch {
      const text = await res.text().catch(() => "");
      if (text) detail = text;
    }
    throw new ApiError(detail, res.status);
  }

  return (await res.json()) as T;
}

export interface ListMeetingsParams {
  q?: string;
  channel?: string;
  participant?: string;
  tag?: string;
  date_from?: string;
  date_to?: string;
  sort?: MeetingSort;
}

export function getHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/api/health");
}

export function listMeetings(
  params: ListMeetingsParams = {}
): Promise<MeetingListItemOut[]> {
  const search = new URLSearchParams();
  if (params.q?.trim()) search.set("q", params.q.trim());
  if (params.channel?.trim() && params.channel !== "All Meetings") {
    search.set("channel", params.channel.trim());
  }
  if (params.participant?.trim()) {
    search.set("participant", params.participant.trim());
  }
  if (params.tag?.trim()) search.set("tag", params.tag.trim());
  if (params.date_from) search.set("date_from", params.date_from);
  if (params.date_to) search.set("date_to", params.date_to);
  if (params.sort) search.set("sort", params.sort);

  const queryString = search.toString();
  return apiFetch<MeetingListItemOut[]>(
    `/api/meetings${queryString ? `?${queryString}` : ""}`
  );
}

export function createMeeting(
  payload: MeetingCreate
): Promise<MeetingDetailOut> {
  return apiFetch<MeetingDetailOut>("/api/meetings", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function uploadMeeting(formData: FormData): Promise<MeetingDetailOut> {
  return apiFetch<MeetingDetailOut>("/api/meetings/upload", {
    method: "POST",
    body: formData,
  });
}

export function getMeeting(meetingId: string): Promise<MeetingDetailOut> {
  return apiFetch<MeetingDetailOut>(`/api/meetings/${encodeURIComponent(meetingId)}`);
}

export function updateMeeting(
  meetingId: string,
  payload: MeetingUpdate
): Promise<MeetingDetailOut> {
  return apiFetch<MeetingDetailOut>(
    `/api/meetings/${encodeURIComponent(meetingId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function deleteMeeting(
  meetingId: string
): Promise<{ deleted: boolean; id: string }> {
  return apiFetch<{ deleted: boolean; id: string }>(
    `/api/meetings/${encodeURIComponent(meetingId)}`,
    { method: "DELETE" }
  );
}

export function getExportUrl(meetingId: string, format: ExportFormat): string {
  return `${API_BASE}/api/meetings/${encodeURIComponent(meetingId)}/export?format=${format}`;
}

export async function downloadMeetingExport(
  meetingId: string,
  format: ExportFormat,
  fallbackTitle = "meeting"
): Promise<void> {
  const res = await fetch(getExportUrl(meetingId, format), { cache: "no-store" });
  if (!res.ok) {
    throw new ApiError(`Failed to export meeting (${res.status})`, res.status);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = /filename="([^"]+)"/i.exec(disposition);
  const safeName = fallbackTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const filename = match?.[1] || `${safeName || "meeting"}.${format}`;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function listTags(): Promise<TagWithCountOut[]> {
  return apiFetch<TagWithCountOut[]>("/api/tags");
}

export function createActionItem(
  meetingId: string,
  payload: ActionItemCreate
): Promise<ActionItemOut> {
  return apiFetch<ActionItemOut>(
    `/api/meetings/${encodeURIComponent(meetingId)}/action-items`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function updateActionItem(
  itemId: string,
  payload: ActionItemUpdate
): Promise<ActionItemOut> {
  return apiFetch<ActionItemOut>(
    `/api/action-items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function deleteActionItem(
  itemId: string
): Promise<{ deleted: boolean; id: string }> {
  return apiFetch<{ deleted: boolean; id: string }>(
    `/api/action-items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" }
  );
}

export function toggleSegmentHighlight(
  segmentId: string,
  isHighlighted?: boolean
): Promise<TranscriptSegmentOut> {
  return apiFetch<TranscriptSegmentOut>(
    `/api/segments/${encodeURIComponent(segmentId)}/highlight`,
    {
      method: "PATCH",
      body:
        typeof isHighlighted === "boolean"
          ? JSON.stringify({ is_highlighted: isHighlighted })
          : undefined,
    }
  );
}

export function createSegmentAnnotation(
  segmentId: string,
  payload: AnnotationCreate
): Promise<AnnotationOut> {
  return apiFetch<AnnotationOut>(
    `/api/segments/${encodeURIComponent(segmentId)}/annotations`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function deleteAnnotation(
  annotationId: string
): Promise<{ deleted: boolean; id: string }> {
  return apiFetch<{ deleted: boolean; id: string }>(
    `/api/annotations/${encodeURIComponent(annotationId)}`,
    { method: "DELETE" }
  );
}

export function globalSearch(q: string, limit = 25): Promise<GlobalSearchOut> {
  const search = new URLSearchParams({ q, limit: String(limit) });
  return apiFetch<GlobalSearchOut>(`/api/search?${search.toString()}`);
}

export function getAskFredHistory(
  meetingId: string
): Promise<AskFredMessageOut[]> {
  return apiFetch<AskFredMessageOut[]>(
    `/api/meetings/${encodeURIComponent(meetingId)}/ask`
  );
}

export function askFred(
  meetingId: string,
  question: string
): Promise<AskFredMessageOut> {
  return apiFetch<AskFredMessageOut>(
    `/api/meetings/${encodeURIComponent(meetingId)}/ask`,
    {
      method: "POST",
      body: JSON.stringify({ question }),
    }
  );
}
