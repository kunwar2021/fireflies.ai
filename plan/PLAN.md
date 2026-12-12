# Project Plan — Fireflies.ai Clone

Building a full-stack clone of Fireflies.ai using **Next.js (TypeScript)**, **FastAPI**, and **SQLite**. The goal is to nail the actual post-meeting workflow (library -> transcript + synced player -> AI summary & tasks) instead of building a generic notes app.

## Stack Choices

- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, Lucide icons.
- **Backend:** Python 3.11 + FastAPI + SQLAlchemy 2.0 + Pydantic v2.
- **Database:** SQLite (`fireflies.db`). Note to self: enable `PRAGMA foreign_keys=ON` per SQLite connection so cascade deletes actually work.
- **Hosting:** Vercel for `frontend/`, Railway or Fly.io with a mounted persistent volume (`/data/fireflies.db`) for `backend/` so SQLite data survives restarts and redeploys.

## Folder Structure

```text
frontend/
  src/
    app/            # Home, Meetings library, Meeting detail, Topics, Integrations, Settings
    components/     # Sidebar, Navbar, GlobalSearch, Meeting modals, 3-pane detail views
    hooks/          # useAudioSync (shared playback clock + active line tracking)
    lib/            # API client, timestamp/duration formatters, TS types
backend/
  app/
    core/           # Env config & SQLAlchemy DB session
    models/         # ORM tables
    schemas/        # Pydantic request/response models
    routers/        # meetings, action_items, transcript, search, ask_fred
    services/       # transcript parser + summary/Q&A logic
    seed/           # Auto-seeds 6 realistic meetings if DB is empty
  samples/          # Sample .txt, .vtt, and .json transcripts for quick upload testing
  tests/            # Pytest API + parser tests
```

## Features & Scope

### 1. Meetings Library (`/meetings` & `/`)
- List view showing meeting title, date, formatted duration, participant avatars, speaker count, tags, and pending action items.
- Channels in sidebar: *My Meetings*, *All Meetings*, *Uploads*.
- Search + filters for title, participant, date range, and tags, plus sorting by recency or duration.
- Global `Cmd/Ctrl + K` search modal to search across all meetings and jump directly to matching transcript lines.
- Navbar with profile/settings menus, Light/Dark mode toggle, and toast notifications.

### 2. Meeting Detail Page (`/meetings/[id]`)
Matches Fireflies' split workspace:
- **Left panel (Notes & Summary):** Narrative overview, key bullet points, sentiment badge, clickable topic chapters, speaker talk-time breakdown (computed from segment durations, not line count), and an interactive Action Items checklist (add, edit, complete, assign owner, priority, delete, jump to source timestamp).
- **Center panel (Transcript):** Speaker labels with consistent colors, clickable `MM:SS` timestamps, speaker filter chips, and in-transcript search with highlighted matches (`2 of 7` style next/prev navigation). Hover actions for highlights, comments, and soundbites.
- **Right panel (AskFred):** Meeting-scoped Q&A chat with quick prompt pills (*Summarize decisions*, *List blockers*, *Draft follow-up email*) that cite exact `[MM:SS]` timestamps.
- **Bottom bar (Player):** Play/pause, `-10s` / `+10s`, speed (`1x`, `1.25x`, `1.5x`, `2x`), volume, and an interactive waveform seekbar with chapter markers. Clicking any transcript line seeks the player, and playback highlights/scrolls to the active line.

### 3. Meeting CRUD & Exports
- Create a meeting via file upload (`.txt`, `.vtt`, `.srt`, `.json`), pasted text, or manual form.
- Edit title, channel, tags, and participants; delete meetings cleanly.
- Export notes + transcript to Markdown (`.md`), plain text (`.txt`), JSON (`.json`), or Print/PDF.

### 4. Mocked / Coming Soon Pages
Clean placeholder views/modals for features outside scope:
- Live meeting bot (*Add to Live Call*)
- Real-time speech-to-text capture
- Integrations (Zoom, Google Meet, Microsoft Teams, Slack, HubSpot)
- Team sharing & workspace permissions (app assumes a default logged-in user)

## Database Schema (SQLite)

- `meetings` (`id`, `title`, `meeting_date`, `duration_seconds`, `channel`, `source_type`, `summary_overview`, `summary_bullets`, `sentiment`, `created_at`, `updated_at`)
- `participants` (`id`, `meeting_id` FK, `name`, `email`, `role`, `avatar_color`, `talk_time_seconds`, `talk_percentage`)
- `transcript_segments` (`id`, `meeting_id` FK, `participant_id` FK `SET NULL`, `speaker_name`, `start_time_seconds`, `end_time_seconds`, `text`, `sequence_order`, `is_highlighted`)
- `chapters` (`id`, `meeting_id` FK, `title`, `summary`, `start_time_seconds`, `end_time_seconds`, `sequence_order`)
- `action_items` (`id`, `meeting_id` FK, `assignee_name`, `description`, `due_date`, `priority`, `is_completed`, `source_timestamp_seconds`, `created_at`)
- `tags` & `meeting_tags` (many-to-many topic tags)
- `segment_annotations` (`id`, `meeting_id` FK, `segment_id` FK, `kind` [`comment` | `soundbite`], `author_name`, `content`, `created_at`)
- `ask_fred_messages` (`id`, `meeting_id` FK, `role`, `content`, `citations`, `created_at`)

## Parsing & Summary Logic

- **Transcript parser:** Dedicated handling for `.vtt` (`<v Speaker>`), `.srt`, `.json`, and `.txt` / raw text (`[MM:SS] Speaker: ...`). If timestamps are missing, estimate sequential timestamps from word count (~140 WPM) so the player still works.
- **Summary & AskFred:** Uses an optional LLM key (`GEMINI_API_KEY` or `OPENAI_API_KEY` in `backend/.env` only) with Pydantic validation when available, and falls back to deterministic extraction (commitment-phrase action item matching, time-window chaptering, keyword-overlap retrieval with `[MM:SS]` citations) so the app works reliably out of the box without requiring API keys.

## Build Order & Timeline (Due Sun, Dec 13, 11:59 PM IST)

1. **Backend + DB + Seed + Tests:** Models, migrations/auto-init on startup, REST routes, parser, summary/Q&A service, 6 seeded meetings, `samples/`, `pytest`.
2. **Frontend Shell + Library:** Next.js layout, Light/Dark theme, Global Search, Meetings Library filters, Create/Upload/Edit/Delete modals, toasts.
3. **Meeting Detail + Player Sync:** 3-pane detail view, interactive transcript, AskFred, annotations, exports, and `useAudioSync` seekbar.
4. **Placeholders + README:** Coming Soon pages, architecture & ER diagram in `README.md`, setup/assumptions.
5. **Deploy & QA:** Deploy backend (persistent SQLite volume) + frontend (Vercel), test persistence across refreshes, verify repo has zero secrets before final submission.
