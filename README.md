# Fireflies.ai Clone — Meeting Notes & Transcription Platform

A full-stack meeting assistant web app inspired by **Fireflies.ai**, built with **Next.js (TypeScript)**, **FastAPI**, and **SQLite**. It covers the core post-meeting workflow: browsing a searchable meeting library, reviewing timestamped transcripts alongside a synced waveform player, managing AI-extracted summaries and action items, tracking cross-meeting tasks, and querying meeting context with AskFred.

- **Live Demo (Vercel):** https://fireflies-ai-two.vercel.app
- **Backend API (Railway + persistent `/data` volume):** https://firefliesai-production-7b1d4559.up.railway.app
- **Source Repository:** https://github.com/kunwar2021/fireflies.ai

---

## Screenshots

### Home Workspace & AskFred Prompt Bar
![Home Workspace](docs/screenshots/home-workspace.png)

### Meetings Library & Filters
![Meetings Library](docs/screenshots/meetings-library.png)

### Meeting Detail Notepad (Summary, Transcript, AskFred & Waveform Player)
![Meeting Detail View](docs/screenshots/meeting-detail.png)

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React |
| **Backend** | Python 3.11, FastAPI, SQLAlchemy 2.0, Pydantic v2, Uvicorn |
| **Database** | SQLite (`fireflies.db`) with `PRAGMA foreign_keys=ON` enforced per connection |
| **Testing** | Pytest (15 tests), FastAPI TestClient / HTTPX, TypeScript (`tsc --noEmit`), ESLint |

---

## Features Implemented

### Core Features
- **Home & Meetings Library (`/`, `/meetings`):** Dual-rail workspace matching Fireflies' post-sign-in UI, channel filtering (*All Meetings*, *My Meetings*, *Uploads*), search by title/participant/transcript, date presets, participant dropdown, topic tag pills, and sorting by recency or duration.
- **Meeting Detail "Notepad" (`/meetings/[id]`):** Split-pane workspace featuring AI summary, sentiment pill, clickable chapters, speaker talk-time analytics, interactive action items CRUD, searchable transcript (`1 of N` navigation + highlighted matches), and AskFred Q&A.
- **Synced Waveform Media Player:** Sticky bottom player with Play/Pause (`Space` shortcut), `-10s` / `+10s`, 44-bar clickable waveform seekbar with chapter markers, playback speeds (`1x`–`2x`), and bidirectional click-to-seek / active-line tracking.
- **Meeting CRUD & Multi-Format Ingestion:** Create via file upload (`.txt`, `.vtt`, `.srt`, `.json`), raw pasted transcript, or manual form; edit title, channel, tags, and participants; delete with confirmation; toast feedback on every mutation.

### Bonus Features & Extensions
- **Global Search (`Cmd/Ctrl + K` & Home Inline Search):** Searches across all meeting titles, participants, and spoken transcript lines with direct jump-to-timestamp navigation (`/meetings/[id]?t=<sec>`).
- **Cross-Meeting Task Manager (`/tasks`):** Aggregates action items across all meetings with status (`Open`/`Completed`/`All`), priority, and assignee filters plus timestamp jump links.
- **Annotations (Highlights, Comments & Soundbites):** Bookmark transcript segments, attach comments, or clip soundbites persisted in SQLite.
- **AskFred AI Chat:** Grounded per-meeting Q&A returning clickable `[MM:SS]` timestamp citations and explicit unmentioned-topic handling.
- **Exports:** Download meeting summaries and transcripts as Markdown (`.md`), plain text (`.txt`), JSON (`.json`), or printable PDF.
- **Light & Dark Theme:** Obsidian dark default matching Fireflies, with a persistent Light Mode toggle.

### Coming Soon Placeholders
- **Live Meeting Bot (`/live-bot`):** Preview for adding Fred to live Zoom, Meet, or Teams calls.
- **Integrations, Speech-to-Text & Team Sharing (`/integrations`, `/settings`):** Placeholder cards for Zoom, Google Meet, Microsoft Teams, Slack, HubSpot, Salesforce, real-time transcription, and workspace sharing.
- **Scheduler, Daily Brief & Meeting Prep (`/scheduler`):** Placeholder previews for calendar booking links and pre-call digests.

---

## Architecture Overview

```text
+-----------------------------------+        REST / JSON        +----------------------------------------+
|       Next.js Frontend            |  <--------------------->  |            FastAPI Backend             |
|  - Home & Meetings Library        |   NEXT_PUBLIC_API_URL     |  - Routers: meetings, action_items,    |
|  - 3-Pane Notepad Detail View     |                           |    transcript, search, ask_fred        |
|  - Task Manager & Topic Trackers  |                           |  - Transcript Parser (.txt/.vtt/.srt/  |
|  - Synced Waveform Player         |                           |    .json & raw paste)                  |
|  - Cmd+K Search, Modals & Exports |                           |  - Dual-Mode AI (Optional LLM +        |
+-----------------------------------+                           |    grounded offline fallback)          |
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

- **Relational Integrity on SQLite:** SQLite disables foreign-key enforcement per connection by default. `backend/app/core/database.py` registers a SQLAlchemy `connect` listener running `PRAGMA foreign_keys=ON` so `ON DELETE CASCADE` and `ON DELETE SET NULL` behave reliably when deleting meetings, segments, or participants.
- **Duration-Weighted Speaker Analytics:** Rather than counting speaker turns, `transcript_parser.py` computes `talk_time_seconds` and `talk_percentage` from actual `(end_time_seconds - start_time_seconds)` segment durations. When plain-text transcripts omit timestamps, sequential timestamps are estimated at ~140 words per minute.
- **Dual-Mode Summary & AskFred Engine:** `summary_generator.py` and `ask_fred_service.py` call Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`) or OpenAI (`gpt-4o-mini`) when `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured on the backend, with Pydantic schema validation and timestamp clamping. When no key is configured (or an upstream call fails), both fall back cleanly to deterministic extraction (commitment-phrase action items, time-window chapters, topic-bigram retrieval, and explicit unmentioned-topic detection).
- **UTC Datetime Normalization:** SQLite stores `DateTime` columns without timezone metadata; `backend/app/schemas/meeting.py` normalizes stored datetimes via a Pydantic `AfterValidator` (`UTCDatetime`) so API responses always emit explicit UTC offsets (`Z` / `+00:00`) and render accurately across timezones.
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
| `GET /api/health` | Health check (`status`, `database`, `ai_mode`) |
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
# Optional: set GEMINI_API_KEY (and GEMINI_MODEL, default gemini-3.5-flash-lite) or OPENAI_API_KEY inside backend/.env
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

## Deployment Notes (Persistent SQLite)

1. **Backend (`backend/Dockerfile`) on Railway:**
   - Deployed from `backend/` with a persistent volume mounted at `/data` (`DATABASE_URL=sqlite:////data/fireflies.db`), ensuring all created meetings, tasks, annotations, and AskFred chats persist across restarts and redeploys.
   - `CORS_ORIGINS` allows the production Vercel domain and local development origin.
   - Optional server-only `GEMINI_API_KEY` or `OPENAI_API_KEY` can be configured in Railway Variables.
2. **Frontend (`frontend/`) on Vercel:**
   - Root Directory set to `frontend`, with `NEXT_PUBLIC_API_URL` pointing to the Railway backend URL.

---

## Assumptions

- **User Identity:** Assumes a default logged-in workspace user (`Elena Lin`) as real authentication is out of scope.
- **Audio Playback:** Real speech-to-text and raw audio recording are out of scope; the media player uses a synchronized playback clock and 44-bar waveform scrubber paired with Web Audio feedback so clicking transcript lines, chapter pills, or AskFred citations seeks accurately.
- **Dual-Mode AI:** Summary and AskFred endpoints work offline with deterministic extraction or with a live LLM when `GEMINI_API_KEY` / `OPENAI_API_KEY` is set in Railway Variables (alongside `GEMINI_MODEL`, defaulting to `gemini-3.5-flash-lite`).

---

## Known limitations

- Participants are stored per meeting; a production version would use a people table with a join table.
