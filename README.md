# Fireflies.ai Clone — Meeting Notes & Transcription Platform

A full-stack meeting assistant web app inspired by **Fireflies.ai**, built with **Next.js (TypeScript)**, **FastAPI**, and **SQLite**. It covers the core post-meeting workflow: browsing a searchable meeting library, reviewing timestamped transcripts alongside a synced waveform player, managing AI-extracted summaries and action items, and querying meeting context with AskFred.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React |
| **Backend** | Python 3.11, FastAPI, SQLAlchemy 2.0, Pydantic v2, Uvicorn |
| **Database** | SQLite (`fireflies.db`) with `PRAGMA foreign_keys=ON` enforced per connection |
| **Testing** | Pytest, FastAPI TestClient / HTTPX, TypeScript (`tsc --noEmit`), ESLint |

---

## Architecture Overview

```text
+-----------------------------------+        REST / JSON        +----------------------------------------+
|       Next.js Frontend            |  <--------------------->  |            FastAPI Backend             |
|  - Home & Meetings Library        |   NEXT_PUBLIC_API_URL     |  - Routers: meetings, action_items,    |
|  - 3-Pane Notepad Detail View     |                           |    transcript, search, ask_fred        |
|  - Synced Waveform Player         |                           |  - Transcript Parser (.txt/.vtt/.srt/  |
|  - Cmd+K Global Search & Modals   |                           |    .json & raw paste)                  |
|  - Light / Dark Theme & Exports   |                           |  - Dual-Mode AI (Optional LLM +        |
+-----------------------------------+                           |    deterministic offline fallback)     |
                                                                +-------------------+--------------------+
                                                                                    |
                                                                                    v
                                                                +----------------------------------------+
                                                                |         SQLite (SQLAlchemy 2.0)        |
                                                                |  9 normalized tables, cascade deletes, |
                                                                |  auto-init + idempotent seed on boot   |
                                                                +----------------------------------------+
```

### Key Engineering Decisions

- **Relational Integrity on SQLite:** SQLite disables foreign-key enforcement per connection by default. `backend/app/core/database.py` registers a SQLAlchemy `connect` listener running `PRAGMA foreign_keys=ON` so `ON DELETE CASCADE` and `ON DELETE SET NULL` behave predictably when deleting meetings, segments, or participants.
- **Duration-Weighted Speaker Analytics:** Rather than counting speaker turns, `transcript_parser.py` computes `talk_time_seconds` and `talk_percentage` from actual `(end_time_seconds - start_time_seconds)` segment durations. When plain-text transcripts omit timestamps, sequential timestamps are estimated at ~140 words per minute.
- **Dual-Mode Summary & AskFred Engine:** `summary_generator.py` and `ask_fred_service.py` optionally call Gemini or OpenAI when `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured in `backend/.env` (with Pydantic validation and timestamp clamping). When no key is configured, both fall back cleanly to deterministic extraction (commitment-phrase action-item detection, time-window chaptering, and token-overlap retrieval with `[MM:SS]` citations), so the app works reliably out of the box without external API dependencies.
- **Single-Clock Audio-Transcript Sync:** `useAudioSync` drives the bottom 44-bar waveform seekbar, tabular elapsed timer, playback speeds (`1x`–`2x`), chapter tracking, and active transcript line highlighting from a single clock source so seeking by clicking a transcript line, chapter pill, or AskFred citation stays synchronized.

---

## Database Schema

The schema uses 9 normalized tables in SQLite (`backend/app/models/meeting.py`):

```mermaid
erDiagram
    meetings ||--o{ participants : has
    meetings ||--o{ transcript_segments : contains
    meetings ||--o{ chapters : groups
    meetings ||--o{ action_items : tracks
    meetings ||--o{ segment_annotations : stores
    meetings ||--o{ ask_fred_messages : logs
    meetings }o--o{ tags : categorized_by
    participants ||--o{ transcript_segments : speaks
    transcript_segments ||--o{ segment_annotations : annotated_with
```

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| `meetings` | Core meeting metadata & AI summary | `id`, `title`, `meeting_date`, `duration_seconds`, `channel`, `source_type`, `summary_overview`, `summary_bullets` (JSON), `sentiment`, `created_at`, `updated_at` |
| `participants` | Attendees & speaker talk-time metrics | `id`, `meeting_id` (FK), `name`, `email`, `role`, `avatar_color`, `talk_time_seconds`, `talk_percentage` |
| `transcript_segments` | Ordered, timestamped dialogue lines | `id`, `meeting_id` (FK), `participant_id` (FK `SET NULL`), `speaker_name`, `start_time_seconds`, `end_time_seconds`, `text`, `sequence_order`, `is_highlighted` |
| `chapters` | Timeline sections / topic outline | `id`, `meeting_id` (FK), `title`, `summary`, `start_time_seconds`, `end_time_seconds`, `sequence_order` |
| `action_items` | Interactive tasks & follow-ups | `id`, `meeting_id` (FK), `assignee_name`, `description`, `due_date`, `priority`, `is_completed`, `source_timestamp_seconds`, `created_at` |
| `tags` & `meeting_tags` | Normalized many-to-many topic tags | `tags(id, name, color)`, `meeting_tags(meeting_id, tag_id)` |
| `segment_annotations` | Comments & clipped soundbites | `id`, `meeting_id` (FK), `segment_id` (FK), `kind` (`comment` \| `soundbite`), `author_name`, `content`, `created_at` |
| `ask_fred_messages` | Persisted per-meeting Q&A & citations | `id`, `meeting_id` (FK), `role`, `content`, `citations` (JSON), `created_at` |

---

## API Overview

| Method & Endpoint | Description |
| :--- | :--- |
| `GET /api/health` | Health check (`status`, `ai_mode`) |
| `GET /api/meetings` | List meetings with filters (`q`, `channel`, `participant`, `tag`, `date_from`, `date_to`, `sort=recent\|oldest\|duration`) |
| `POST /api/meetings` | Create a meeting via structured JSON form / transcript |
| `POST /api/meetings/upload` | Create a meeting from uploaded `.txt`, `.vtt`, `.srt`, `.json` file or pasted text |
| `GET /api/meetings/{id}` | Fetch full meeting detail (participants, segments, chapters, action items, annotations, AskFred history) |
| `PATCH /api/meetings/{id}` | Update meeting title, channel, date, tags, participants, or summary overview |
| `DELETE /api/meetings/{id}` | Delete a meeting and cascade all child records |
| `GET /api/meetings/{id}/export` | Export meeting summary & transcript (`format=md\|txt\|json`) |
| `GET /api/tags` | List all tags with associated meeting counts |
| `POST /api/meetings/{id}/action-items` | Add a new action item |
| `PATCH /api/action-items/{item_id}` | Edit task description, assignee, priority, due date, or completion state |
| `DELETE /api/action-items/{item_id}` | Delete an action item |
| `PATCH /api/segments/{segment_id}/highlight` | Toggle segment highlight state |
| `POST /api/segments/{segment_id}/annotations` | Add a comment or soundbite clip to a transcript segment |
| `DELETE /api/annotations/{annotation_id}` | Remove an annotation |
| `GET /api/search?q=...` | Cross-meeting search returning matching meetings and timestamped transcript snippets |
| `GET /api/meetings/{id}/ask` | Retrieve AskFred Q&A history for a meeting |
| `POST /api/meetings/{id}/ask` | Ask a question about the meeting and receive a grounded answer with `[MM:SS]` citations |

---

## Local Setup

### Prerequisites
- Python 3.11+
- Node.js 20+ and npm

### 1. Backend (`backend/`)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

On first startup, FastAPI automatically creates the SQLite schema and seeds **6 sample meetings** if the database is empty. Interactive API docs are available at `http://localhost:8000/docs`.

Ready-to-test upload fixtures are included in `backend/samples/`:
- `backend/samples/product-sync.txt`
- `backend/samples/customer-call.vtt`
- `backend/samples/sprint-retro.json`

Run the backend test suite:

```bash
cd backend
pytest -v
```

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

Verify types, linting, and production build:

```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## Deployment Guide (Persistent Data)

1. **Backend (`backend/Dockerfile`) on Railway or Fly.io:**
   - Deploy from `backend/` using the included `Dockerfile`.
   - Attach a **persistent volume** mounted at `/data` (the Dockerfile defaults `DATABASE_URL=sqlite:////data/fireflies.db`, so all created meetings, edits, tasks, annotations, and AskFred chats persist across restarts and redeploys).
   - Set `CORS_ORIGINS` to your deployed frontend URL (e.g., `https://your-app.vercel.app`).
2. **Frontend (`frontend/`) on Vercel:**
   - Set the Root Directory to `frontend`.
   - Add environment variable `NEXT_PUBLIC_API_URL` pointing to your deployed FastAPI backend URL.

---

## Assumptions & Placeholders

- **User Identity:** Assumes a single default logged-in user (`Elena Lin`) as real authentication is out of scope.
- **Audio Playback:** Real speech-to-text and raw audio recording are out of scope; the media player uses a synchronized playback clock and waveform scrubber paired with Web Audio feedback so clicking transcript lines, chapter pills, or AskFred citations seeks accurately.
- **Coming Soon Placeholders:** Dedicated placeholder views are included for **Live Meeting Bot** (`/live-bot`), **Integrations** (Zoom, Google Meet, Microsoft Teams, Slack, HubSpot, Salesforce), **Real-Time Speech-to-Text**, and **Team Sharing & Collaboration** (`/integrations` and `/settings`).
