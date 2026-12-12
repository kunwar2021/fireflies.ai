# Fireflies.ai Clone — Meeting Notes & Transcription Platform

[![CI](https://github.com/kunwar2021/fireflies.ai/actions/workflows/ci.yml/badge.svg)](https://github.com/kunwar2021/fireflies.ai/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi)
![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?logo=sqlite)

Full-stack Fireflies.ai workspace clone built with **Next.js (TypeScript)**, **FastAPI**, and **SQLite**. It covers the core post-meeting workflow: browsing and filtering a library of calls, scrubbing timestamped transcripts synced to a 44-bar waveform player, editing summaries and action items, and asking AskFred grounded questions about what happened on a call.

- **Live App (Vercel):** https://fireflies-ai-two.vercel.app
- **Backend API (Railway + `/data` volume):** https://firefliesai-production-7b1d4559.up.railway.app
- **API Docs (Swagger):** https://firefliesai-production-7b1d4559.up.railway.app/docs

---

## Screenshots

### Home Workspace & Prompt Bar
![Home Workspace](docs/screenshots/home-workspace.png)

### Meetings Library & Filters
![Meetings Library](docs/screenshots/meetings-library.png)

### Meeting Detail Notepad (Summary, Transcript, AskFred & Waveform Player)
![Meeting Detail View](docs/screenshots/meeting-detail.png)

---

## Tech Stack

| Layer | Choices |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons |
| **Backend** | Python 3.11, FastAPI, SQLAlchemy 2.0, Pydantic v2, Uvicorn |
| **Database** | SQLite (`fireflies.db`) with `PRAGMA foreign_keys=ON` and WAL mode |
| **AI & Fallback** | Gemini (`gemini-3.5-flash-lite` default + failover) or OpenAI, plus offline fallback |
| **Verification** | Pytest (16 integration tests), `tsc --noEmit`, ESLint, GitHub Actions CI |

---

## What's Inside

### Core Workflow (`/`, `/meetings`, `/meetings/[id]`)
- **Meetings Library:** Dual-rail Fireflies dark workspace with channel tabs (*All Meetings*, *My Meetings*, *Uploads*), keyword search across titles/participants/transcripts, date presets, participant dropdown, topic pills, and sorting by recency or duration.
- **3-Pane Meeting Notepad:** AI overview + bullet points + sentiment badge, clickable chapters, duration-weighted speaker talk-time bars, inline action item CRUD, searchable transcript (`1 of N` prev/next jump + `<mark>` highlights), and AskFred Q&A.
- **Synced Waveform Player:** Sticky bottom bar with Play/Pause (`Space` shortcut), `-10s` / `+10s`, 44-bar clickable scrubber with chapter dots, playback speed (`1x`–`2x`), and two-way click-to-seek between transcript lines and the audio bar.
- **Create, Edit & Delete:** Upload `.txt`, `.vtt`, `.srt`, or `.json` files (validated for UTF-8 and 5 MB max), paste raw transcripts, or fill out the form; rename meetings inline (which also updates the overview text), manage participants, and delete with confirmation + toasts.

### Extras & Placeholders
- **Extras Built:** `Cmd/Ctrl + K` global search jumping to `/meetings/[id]?t=<sec>`, cross-meeting `/tasks` board, segment highlights/comments/soundbites, `.md`/`.txt`/`.json`/PDF exports, topic tags (`/topics`), and persistent Dark/Light theme.
- **Coming Soon Pages:** Placeholder screens for Live Bot (`/live-bot`), Scheduler (`/scheduler`), Integrations (`/integrations`), and Settings (`/settings`).

---

## Project Layout

```text
.
├── .github/workflows/ci.yml   # Runs pytest, tsc, lint, and next build on push
├── backend/
│   ├── app/
│   │   ├── core/              # Settings (Pydantic), SQLite engine + WAL/FK hooks
│   │   ├── models/            # 9 SQLAlchemy 2.0 ORM tables
│   │   ├── routers/           # meetings, action_items, transcript, search, ask_fred, health
│   │   ├── schemas/           # Request/response models + UTCDatetime normalizer
│   │   ├── seed/              # Idempotent startup seeding (6 sample meetings)
│   │   └── services/          # Transcript parser, LLM client, summary & AskFred engines
│   ├── samples/               # Ready-to-upload .txt, .vtt, and .json test fixtures
│   ├── tests/                 # 16 FastAPI TestClient integration tests
│   ├── Dockerfile             # Production container using /data/fireflies.db
│   └── railway.json           # Healthcheck + always-on restart config
├── frontend/
│   ├── src/app/               # Next.js App Router pages (11 routes)
│   ├── src/components/        # Layout shell, meeting cards/modals, detail panes, player
│   ├── src/hooks/             # Single-clock audio/transcript sync hook (useAudioSync)
│   └── src/lib/               # Typed API client with GET retries, formatters, TS types
└── docs/screenshots/          # Live UI screenshots
```

---

## Architecture & Engineering Notes

```text
+-----------------------------------+        REST / JSON        +----------------------------------------+
|       Next.js Frontend            |  <--------------------->  |            FastAPI Backend             |
|  - Home & Meetings Library        |   NEXT_PUBLIC_API_URL     |  - Routers: meetings, action_items,    |
|  - 3-Pane Notepad Detail View     |                           |    transcript, search, ask_fred        |
|  - Tasks & Topic Trackers         |                           |  - Multi-format parser (.txt/.vtt/     |
|  - Synced Waveform Player         |                           |    .srt/.json & raw paste)             |
|  - Cmd+K Search, Modals & Exports |                           |  - Gemini LLM + deterministic fallback |
+-----------------------------------+                           +-------------------+--------------------+
                                                                                    |
                                                                                    v
                                                                +----------------------------------------+
                                                                |         SQLite (SQLAlchemy 2.0)        |
                                                                |  9 tables, WAL mode, FK cascades,      |
                                                                |  auto-init + idempotent seed on boot   |
                                                                +----------------------------------------+
```

A few deliberate decisions behind the code:

- **Enforcing SQLite Foreign Keys & Concurrency:** SQLite turns off foreign-key checks per connection unless explicitly enabled, and long LLM calls shouldn't hold DB write locks. `backend/app/core/database.py` runs `PRAGMA foreign_keys=ON`, `busy_timeout=5000`, and `journal_mode=WAL` on every connection, while `ask_fred.py` finishes the Gemini HTTP call before opening its DB write transaction.
- **Dual-Mode AI With Real Fallback:** If `GEMINI_API_KEY` (or `OPENAI_API_KEY`) is configured, summaries and AskFred call the LLM (`gemini-3.5-flash-lite` by default with automatic model failover and timestamp clamping). If no key is set or an upstream call times out, both fall back to deterministic logic (regex action-item extraction, stemmed keyword scoring that surfaces `"closest related lines"`, and `"not discussed"` only when nothing matches).
- **Duration-Weighted Talk Time:** `transcript_parser.py` derives speaker share from `(end_time_seconds - start_time_seconds)` rather than turn counts. For untimestamped plain text, timestamps are estimated at ~140 WPM.
- **Explicit UTC Serialization:** SQLite drops timezone offsets on stored `DateTime` values. `UTCDatetime` in `backend/app/schemas/meeting.py` normalizes naive datetimes back to UTC (`Z` / `+00:00`) so browser timestamps convert cleanly across timezones.
- **Single-Clock Player Sync:** `useAudioSync` drives the waveform bar, chapter highlights, speed toggle, and active transcript line from one timer, with `useDeferredValue` keeping in-transcript search responsive on long calls.

---

## Database Schema

Nine normalized tables in `backend/app/models/meeting.py`:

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
| `meetings` | Core metadata & AI summary | `id`, `title`, `meeting_date`, `duration_seconds`, `channel`, `source_type`, `summary_overview`, `summary_bullets` (JSON), `sentiment`, `created_at`, `updated_at` |
| `participants` | Attendees & speaker metrics | `id`, `meeting_id` (FK), `name`, `email`, `role`, `avatar_color`, `talk_time_seconds`, `talk_percentage` |
| `transcript_segments` | Ordered dialogue lines | `id`, `meeting_id` (FK), `participant_id` (FK `SET NULL`), `speaker_name`, `start_time_seconds`, `end_time_seconds`, `text`, `sequence_order`, `is_highlighted` |
| `chapters` | Topic outline / timeline | `id`, `meeting_id` (FK), `title`, `summary`, `start_time_seconds`, `end_time_seconds`, `sequence_order` |
| `action_items` | Interactive tasks | `id`, `meeting_id` (FK), `assignee_name`, `description`, `due_date`, `priority`, `is_completed`, `source_timestamp_seconds`, `created_at` |
| `tags` & `meeting_tags` | Topic labels (many-to-many) | `tags(id, name, color)`, `meeting_tags(meeting_id, tag_id)` |
| `segment_annotations` | Comments & soundbite clips | `id`, `meeting_id` (FK), `segment_id` (FK), `kind` (`comment` \| `soundbite`), `author_name`, `content`, `created_at` |
| `ask_fred_messages` | Per-meeting Q&A log | `id`, `meeting_id` (FK), `role`, `content`, `citations` (JSON), `created_at` |

---

## API Endpoints

| Method & Path | What It Does |
| :--- | :--- |
| `GET /api/health` | Status check (`status`, `database`, `ai_mode`) |
| `GET /api/meetings` | Filter/sort meetings (`q`, `channel`, `participant`, `tag`, `date_from`, `date_to`, `sort=recent\|oldest\|duration`) |
| `POST /api/meetings` | Create meeting from structured JSON payload |
| `POST /api/meetings/upload` | Create meeting from `.txt`, `.vtt`, `.srt`, `.json` upload or pasted text |
| `GET /api/meetings/{id}` | Full meeting detail (speakers, segments, chapters, tasks, annotations, AskFred chat) |
| `PATCH /api/meetings/{id}` | Update title (with summary sync), channel, date, tags, participants, or summary |
| `DELETE /api/meetings/{id}` | Delete meeting and cascade child records |
| `GET /api/meetings/{id}/export` | Download transcript & notes (`format=md\|txt\|json`) |
| `GET /api/tags` | Tags with meeting counts |
| `POST /api/meetings/{id}/action-items` | Add action item |
| `PATCH /api/action-items/{item_id}` | Edit task text, assignee, priority, due date, or completion status |
| `DELETE /api/action-items/{item_id}` | Delete action item |
| `PATCH /api/segments/{segment_id}/highlight` | Toggle segment highlight |
| `POST /api/segments/{segment_id}/annotations` | Add comment or soundbite clip |
| `DELETE /api/annotations/{annotation_id}` | Remove annotation |
| `GET /api/search?q=...` | Global search across titles, speakers, and transcript lines |
| `GET /api/meetings/{id}/ask` | Load AskFred message history |
| `POST /api/meetings/{id}/ask` | Ask a question and get a grounded answer + `[MM:SS]` citations |

---

## Running Locally

Requires **Python 3.11+** and **Node.js 20+**.

### Backend (`backend/`)

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS / Linux:      source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Optional: set GEMINI_API_KEY (or OPENAI_API_KEY) in backend/.env
uvicorn app.main:app --reload --port 8000
```

First startup creates `fireflies.db` and seeds **6 sample meetings** automatically. Sample upload files are in `backend/samples/` (`product-sync.txt`, `customer-call.vtt`, `sprint-retro.json`).

```bash
cd backend
pytest -v
```

### Frontend (`frontend/`)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Run checks:

```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## Deployment

- **Backend (`backend/Dockerfile`) on Railway:** Persistent volume mounted at `/data` (`DATABASE_URL=sqlite:////data/fireflies.db`), `CORS_ORIGINS` set for Vercel + localhost, and optional `GEMINI_API_KEY` stored server-side.
- **Frontend (`frontend/`) on Vercel:** Root directory set to `frontend`, `NEXT_PUBLIC_API_URL` pointing to the Railway URL.

---

## Assumptions

- **Workspace User:** Defaults to a logged-in profile (`Elena Lin`) since real authentication is out of scope.
- **Audio Player:** Uses a synchronized playback timer with Web Audio feedback instead of live speech-to-text or audio files.
- **LLM Mode:** Works offline with deterministic extraction or live via `GEMINI_API_KEY` (`gemini-3.5-flash-lite` default).

---

## Known limitations

- Participants are stored per meeting; a production version would use a people table with a join table.
