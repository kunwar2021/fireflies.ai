from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.meeting import AskFredMessage, Meeting, SegmentAnnotation
from app.schemas.meeting import ActionItemCreate, ParticipantInput
from app.services.meeting_service import build_meeting_record
from app.services.summary_generator import GeneratedChapter, GeneratedMeetingInsights
from app.services.transcript_parser import ParsedSegment, format_timestamp


def _dt_days_ago(days: int, hour: int = 15, minute: int = 0) -> datetime:
    base = datetime.now(timezone.utc).replace(hour=hour, minute=minute, second=0, microsecond=0)
    return base - timedelta(days=days)


def _seed_meetings_payload() -> list[dict]:
    return [
        {
            "title": "Q4 Product Roadmap Sync",
            "meeting_date": _dt_days_ago(1, 16, 0),
            "channel": "My Meetings",
            "tags": ["Product", "Roadmap", "Q4"],
            "participants": [
                ParticipantInput(name="Maya Chen", email="maya@pulsemeet.io", role="VP of Product", avatar_color="#6366f1"),
                ParticipantInput(name="Liam O'Connor", email="liam@pulsemeet.io", role="Engineering Lead", avatar_color="#14b8a6"),
                ParticipantInput(name="Priya Nair", email="priya@pulsemeet.io", role="Head of Design", avatar_color="#ec4899"),
                ParticipantInput(name="David Kim", email="david@pulsemeet.io", role="Staff Frontend Engineer", avatar_color="#f59e0b"),
            ],
            "segments": [
                ParsedSegment("Maya Chen", 0.0, 52.0, "Thanks everyone for making the Q4 roadmap sync. Today we need to lock scope on three bets: Workspace Search v2, Slack Digest Workflows, and Role-Based Permissions.", True),
                ParsedSegment("Liam O'Connor", 52.0, 128.0, "On the backend side, Workspace Search v2 is almost ready for beta. Indexing latency dropped from 900ms to 110ms after switching to incremental chunking."),
                ParsedSegment("David Kim", 128.0, 195.0, "That latency drop unblocks the instant Cmd+K palette on the frontend. I can wire the live search hooks and keyboard navigation this sprint."),
                ParsedSegment("Priya Nair", 195.0, 274.0, "Awesome. From user interviews last week, customers kept asking for transcript snippet previews right inside the search modal so they don't have to open five tabs."),
                ParsedSegment("Maya Chen", 274.0, 345.0, "Agreed, snippet previews with timestamps are non-negotiable for launch. Let's make sure clicking a result opens the meeting right at that timestamp."),
                ParsedSegment("Liam O'Connor", 345.0, 440.0, "One blocker to flag on Role-Based Permissions: our enterprise SSO partner hasn't finalized SCIM group mapping docs, which could delay admin provisioning by a week."),
                ParsedSegment("Maya Chen", 440.0, 515.0, "Good catch, Liam. Let's decouple SCIM sync into a fast-follow milestone in November so basic Workspace Admin vs Member roles can ship in October.", True),
                ParsedSegment("Priya Nair", 515.0, 602.0, "That keeps the permission settings UI super clean too. I'll update the Figma specs for the two-role model and share them by Wednesday."),
                ParsedSegment("David Kim", 602.0, 688.0, "On Slack Digest Workflows, do we want full transcript attachments or just the AI overview, top three action items, and a deep link back to the player?"),
                ParsedSegment("Maya Chen", 688.0, 764.0, "Definitely overview plus action items and a deep link. Full transcripts make Slack channels noisy and reduce click-through back into our workspace."),
                ParsedSegment("Liam O'Connor", 764.0, 845.0, "Makes sense. I'll draft the webhook payload schema and retry queue spec by Friday so the Slack app integration stays resilient during traffic spikes."),
                ParsedSegment("Priya Nair", 845.0, 922.0, "Also, our design QA checklist for the mobile responsive transcript view is ready. Should we target mobile polish in Sprint 14?"),
                ParsedSegment("David Kim", 922.0, 1005.0, "Yes, Sprint 14 works well. I'll benchmark virtualized scrolling for 2-hour transcripts before Friday so mobile scroll stays at 60fps."),
                ParsedSegment("Maya Chen", 1005.0, 1090.0, "Perfect. Let's confirm the October launch window for Search v2 and Slack Digests, and push SCIM provisioning to November 12th.", True),
                ParsedSegment("Liam O'Connor", 1090.0, 1140.0, "Confirmed on my end. I'll circulate the updated Jira epics right after this call."),
            ],
            "insights": GeneratedMeetingInsights(
                summary_overview="Product, Design, and Engineering aligned on Q4 roadmap priorities, locking October delivery for Workspace Search v2 (with timestamped Cmd+K previews) and Slack Digest Workflows. Due to external SSO documentation delays, SCIM group provisioning was decoupled from basic RBAC and scheduled as a November 12th fast-follow.",
                summary_bullets=[
                    "Workspace Search v2 indexing latency dropped from 900ms to 110ms, unblocking instant Cmd+K snippet previews.",
                    "Decided to decouple SCIM group sync to November 12th so core Admin/Member roles ship on time in October.",
                    "Slack Digest Workflows will send AI overviews, top action items, and deep links instead of full transcripts.",
                    "Mobile responsive transcript polish and 60fps virtualized scrolling are slotted for Sprint 14.",
                ],
                sentiment="positive",
                chapters=[
                    GeneratedChapter("Workspace Search v2 Readiness", "Backend indexing dropped to 110ms, enabling instant Cmd+K search with timestamped snippet previews.", 0.0, 345.0),
                    GeneratedChapter("RBAC Scope & SCIM Blocker", "Decoupled external SCIM group mapping into a November fast-follow so core roles ship in October.", 345.0, 602.0),
                    GeneratedChapter("Slack Digests & Sprint 14 Plan", "Aligned on concise Slack digest payloads and confirmed mobile virtualization work for Sprint 14.", 602.0, 1140.0),
                ],
                action_items=[],
            ),
            "action_items": [
                ActionItemCreate(assignee_name="David Kim", description="Wire Cmd+K live search hooks with timestamped snippet previews", due_date="This Sprint", priority="high", source_timestamp_seconds=128.0),
                ActionItemCreate(assignee_name="Priya Nair", description="Update Figma specs for the two-role Admin/Member permissions model", due_date="Wednesday", priority="medium", source_timestamp_seconds=515.0),
                ActionItemCreate(assignee_name="Liam O'Connor", description="Draft Slack Digest webhook payload schema and retry queue spec", due_date="Friday", priority="medium", source_timestamp_seconds=764.0),
                ActionItemCreate(assignee_name="David Kim", description="Benchmark virtualized transcript scrolling for 2-hour meetings", due_date="Friday", priority="low", source_timestamp_seconds=922.0),
            ],
            "annotations": [
                (0, "comment", "Maya Chen", "Pinning these three Q4 bets for our Friday leadership newsletter."),
                (6, "soundbite", "Liam O'Connor", "Key scope decision: decouple SCIM to keep October RBAC launch on track."),
            ],
            "ask_fred": [
                ("What was decided about Role-Based Permissions and SCIM?", "The team decided to decouple SCIM group mapping into a November 12th fast-follow so core Admin vs Member roles can launch in October [07:20] [16:45].", [440.0, 1005.0]),
            ],
        },
        {
            "title": "Customer Discovery — Acme Corp",
            "meeting_date": _dt_days_ago(2, 18, 30),
            "channel": "My Meetings",
            "tags": ["Customer Call", "Enterprise", "Sales"],
            "participants": [
                ParticipantInput(name="Maya Chen", email="maya@pulsemeet.io", role="VP of Product", avatar_color="#6366f1"),
                ParticipantInput(name="Elena Rostova", email="elena@acmecorp.com", role="VP of Operations, Acme", avatar_color="#10b981"),
                ParticipantInput(name="Marcus Vance", email="marcus@acmecorp.com", role="IT Security Lead, Acme", avatar_color="#f97316"),
            ],
            "segments": [
                ParsedSegment("Maya Chen", 0.0, 48.0, "Elena and Marcus, thank you for carving out time today. We'd love to learn how Acme's 140-person customer success org currently handles call notes."),
                ParsedSegment("Elena Rostova", 48.0, 140.0, "Honestly, it's fragmented. Half our CSMs paste raw Zoom transcripts into Notion, and the other half rely on manual CRM notes that never get updated after Friday."),
                ParsedSegment("Maya Chen", 140.0, 195.0, "When those notes fall behind, where does the pain show up first for your leadership team?"),
                ParsedSegment("Elena Rostova", 195.0, 290.0, "Handovers and renewal risk reviews. Last quarter we missed an early churn signal on a $180k account because the objection lived inside an hour-long recording nobody rewatched.", True),
                ParsedSegment("Marcus Vance", 290.0, 385.0, "From the IT side, our biggest concern is data residency and access control. We cannot have external bots joining confidential board calls automatically."),
                ParsedSegment("Maya Chen", 385.0, 465.0, "Completely fair. With our upload and calendar-opt-in controls, admins can restrict auto-join to customer-facing domains and enforce SOC 2 retention windows."),
                ParsedSegment("Marcus Vance", 465.0, 540.0, "That's reassuring. Do you also support exporting structured JSON or Markdown into our internal compliance archive?"),
                ParsedSegment("Maya Chen", 540.0, 610.0, "Yes, every meeting supports one-click Markdown, plain text, and full JSON exports including speaker talk-time and action items."),
                ParsedSegment("Elena Rostova", 610.0, 705.0, "Wait—talk-time analytics would be huge for coaching. Right now managers listen to three calls a week just to check if reps are over-talking during discovery."),
                ParsedSegment("Maya Chen", 705.0, 780.0, "We compute talk-time directly from utterance durations rather than line counts, so you get an accurate rep-to-customer ratio on every call.", True),
                ParsedSegment("Marcus Vance", 780.0, 855.0, "If we run a 30-day pilot with 15 CSMs, what does security review require from our side?"),
                ParsedSegment("Maya Chen", 855.0, 930.0, "I'll send over our SOC 2 Type II summary, data processing addendum, and a sandbox workspace link by tomorrow morning."),
                ParsedSegment("Elena Rostova", 930.0, 1015.0, "If Marcus signs off on security next week, we want to kick off the pilot on the 1st with our East Coast CS pod."),
                ParsedSegment("Maya Chen", 1015.0, 1080.0, "Fantastic. I'll follow up with a pilot success checklist and schedule a 20-minute onboarding check-in for Marcus and your pod lead."),
            ],
            "insights": GeneratedMeetingInsights(
                summary_overview="Discovery call with Acme Corp's VP of Operations (Elena) and IT Security Lead (Marcus) uncovered major pain around fragmented Notion/CRM notes and missed churn signals. Acme is keen on a 30-day pilot with 15 CSMs starting the 1st, contingent on security review of SOC 2 and domain opt-in controls.",
                summary_bullets=[
                    "Acme's 140-person CS org struggles with inconsistent manual CRM updates and missed renewal risks ($180k churn example).",
                    "IT Security requires strict opt-in call policies and structured JSON/Markdown exports for compliance archiving.",
                    "Elena highlighted speaker talk-time ratios as a major coaching win for CS managers.",
                    "Target pilot: 15 CSMs in the East Coast pod for 30 days pending Marcus's security sign-off.",
                ],
                sentiment="positive",
                chapters=[
                    GeneratedChapter("Current Workflow & Churn Pain", "Elena described fragmented Zoom-to-Notion workflows and a missed $180k renewal risk signal.", 0.0, 290.0),
                    GeneratedChapter("Security, Compliance & Exports", "Marcus reviewed data residency, auto-join restrictions, and structured JSON/Markdown exports.", 290.0, 610.0),
                    GeneratedChapter("Talk-Time Coaching & Pilot Plan", "Aligned on a 30-day, 15-seat East Coast CS pilot pending security sign-off.", 610.0, 1080.0),
                ],
                action_items=[],
            ),
            "action_items": [
                ActionItemCreate(assignee_name="Maya Chen", description="Send SOC 2 Type II summary, DPA, and sandbox workspace link to Marcus", due_date="Tomorrow", priority="high", source_timestamp_seconds=855.0),
                ActionItemCreate(assignee_name="Marcus Vance", description="Complete IT security review for the 15-seat CS pilot", due_date="Next Week", priority="high", source_timestamp_seconds=930.0),
                ActionItemCreate(assignee_name="Maya Chen", description="Share pilot success checklist and schedule onboarding check-in with East Coast CS pod", due_date="Friday", priority="medium", source_timestamp_seconds=1015.0),
            ],
            "annotations": [
                (3, "soundbite", "Maya Chen", "Strong enterprise pain point: $180k account churn signal buried in an hour-long call."),
            ],
            "ask_fred": [
                ("What are Acme Corp's main security requirements?", "Marcus emphasized data residency, preventing bots from auto-joining confidential internal calls, and needing structured JSON/Markdown compliance exports [04:50] [07:45].", [290.0, 465.0]),
            ],
        },
        {
            "title": "Frontend Architecture Review",
            "meeting_date": _dt_days_ago(3, 14, 0),
            "channel": "All Meetings",
            "tags": ["Engineering", "Frontend", "Architecture"],
            "participants": [
                ParticipantInput(name="David Kim", email="david@pulsemeet.io", role="Staff Frontend Engineer", avatar_color="#f59e0b"),
                ParticipantInput(name="Sophia Patel", email="sophia@pulsemeet.io", role="Senior Frontend Engineer", avatar_color="#3b82f6"),
                ParticipantInput(name="Liam O'Connor", email="liam@pulsemeet.io", role="Engineering Lead", avatar_color="#14b8a6"),
            ],
            "segments": [
                ParsedSegment("David Kim", 0.0, 58.0, "Let's review the state architecture for the 3-pane Meeting Detail workspace—specifically how playback syncs with the transcript, chapter markers, and AskFred citations."),
                ParsedSegment("Sophia Patel", 58.0, 142.0, "Right now if we store currentTime in React context at the page root, every keystroke or tick at 10Hz could re-render the entire AskFred chat panel unless we isolate subscriptions."),
                ParsedSegment("David Kim", 142.0, 220.0, "Exactly. In `useAudioSync`, let's expose a clean imperative `seekTo(seconds)` method and throttle active-segment updates to only fire when `activeSegmentId` actually changes.", True),
                ParsedSegment("Liam O'Connor", 220.0, 295.0, "What about real audio files versus simulated playback when users upload text-only `.vtt` or `.txt` transcripts?"),
                ParsedSegment("David Kim", 295.0, 382.0, "Good question. Our clock engine handles both: if an audio track exists it binds to `HTMLAudioElement`, otherwise a `requestAnimationFrame` virtual clock drives the exact same timeline and waveform."),
                ParsedSegment("Sophia Patel", 382.0, 470.0, "And clicking any timestamp pill in AskFred or an Action Item should call `seekTo` and smoothly scroll that transcript line into view without stealing focus."),
                ParsedSegment("Liam O'Connor", 470.0, 548.0, "Speaking of scrolling, what if a user is manually scrolling up to read an earlier quote while playback is running? Auto-scroll fighting the user is super frustrating."),
                ParsedSegment("Sophia Patel", 548.0, 632.0, "Let's track a `userScrolledRecently` pause window—say 4 seconds—or show a subtle 'Jump to active line' floating pill whenever the active segment leaves the viewport.", True),
                ParsedSegment("David Kim", 632.0, 715.0, "Love that pattern. Let's also keep theme state (Light/Dark) in CSS variables with `next-themes` or a synchronous root script so there's zero flash on reload."),
                ParsedSegment("Liam O'Connor", 715.0, 792.0, "On API typing, are we sharing a strict TypeScript contract matching the FastAPI Pydantic v2 schemas?"),
                ParsedSegment("David Kim", 792.0, 868.0, "Yes, `src/lib/types.ts` mirrors every FastAPI response model 1:1, and `src/lib/api.ts` centralizes error handling and toast notifications."),
                ParsedSegment("Sophia Patel", 868.0, 950.0, "One edge case: what happens when someone deletes a meeting from the detail view or edits participants inline?"),
                ParsedSegment("Liam O'Connor", 950.0, 1025.0, "Deleting should redirect cleanly back to `/meetings` with a confirmation modal and toast; editing participants should re-fetch the detail payload so talk-time stays accurate."),
                ParsedSegment("David Kim", 1025.0, 1100.0, "Agreed. I'll document the `useAudioSync` state diagram and open the PR for the 3-pane layout shell tomorrow."),
            ],
            "insights": GeneratedMeetingInsights(
                summary_overview="Engineering reviewed the Next.js frontend architecture for the 3-pane Meeting Detail workspace. Key decisions included isolating `useAudioSync` updates to active-segment transitions, supporting both real audio and virtual timer playback, and pausing auto-scroll when users inspect earlier transcript lines.",
                summary_bullets=[
                    "Throttle `useAudioSync` state updates to active-segment changes so AskFred and side panels don't re-render at 10Hz.",
                    "Support dual playback clocks: `HTMLAudioElement` when audio exists, and virtual timer fallback for text-only transcripts.",
                    "Add a 4-second scroll-pause guard + 'Jump to active line' pill so auto-scroll never fights manual reading.",
                    "Mirror FastAPI Pydantic v2 models 1:1 inside `src/lib/types.ts`.",
                ],
                sentiment="positive",
                chapters=[
                    GeneratedChapter("useAudioSync State & Performance", "Preventing 10Hz re-renders by updating state only on active segment transitions.", 0.0, 295.0),
                    GeneratedChapter("Virtual Clock & Scroll UX", "Handling text-only playback timelines and smart auto-scroll pause guards.", 295.0, 632.0),
                    GeneratedChapter("API Contracts & Edge Cases", "Aligning TypeScript types with Pydantic schemas and deletion/edit flows.", 632.0, 1100.0),
                ],
                action_items=[],
            ),
            "action_items": [
                ActionItemCreate(assignee_name="David Kim", description="Document useAudioSync state transitions and open PR for 3-pane layout shell", due_date="Tomorrow", priority="high", source_timestamp_seconds=1025.0),
                ActionItemCreate(assignee_name="Sophia Patel", description="Implement scroll-pause guard and 'Jump to active line' floating pill", due_date="Thursday", priority="medium", source_timestamp_seconds=548.0),
            ],
            "annotations": [
                (2, "comment", "David Kim", "Crucial performance boundary: keep high-frequency timer ticks out of React root state."),
            ],
            "ask_fred": [
                ("How does the player handle transcripts without an audio file?", "The `useAudioSync` engine falls back to a virtual `requestAnimationFrame` clock that drives the exact same waveform and active transcript highlighting [04:55].", [295.0]),
            ],
        },
        {
            "title": "Design Critique: Onboarding v2",
            "meeting_date": _dt_days_ago(5, 11, 0),
            "channel": "My Meetings",
            "tags": ["Design", "UX", "Onboarding"],
            "participants": [
                ParticipantInput(name="Priya Nair", email="priya@pulsemeet.io", role="Head of Design", avatar_color="#ec4899"),
                ParticipantInput(name="Chloe Bennett", email="chloe@pulsemeet.io", role="Product Designer", avatar_color="#8b5cf6"),
                ParticipantInput(name="Maya Chen", email="maya@pulsemeet.io", role="VP of Product", avatar_color="#6366f1"),
            ],
            "segments": [
                ParsedSegment("Chloe Bennett", 0.0, 65.0, "Welcome to the Onboarding v2 critique! Last month 34% of new signups dropped off before uploading or connecting their first meeting."),
                ParsedSegment("Priya Nair", 65.0, 138.0, "Yeah, staring at an empty library table feels dead. Let's look at the new 3-step welcome banner and one-click sample transcript flow."),
                ParsedSegment("Chloe Bennett", 138.0, 225.0, "In Frame A, new workspaces start pre-populated with realistic sample meetings AND a subtle 'Try uploading a sample file' dropzone card right above the list."),
                ParsedSegment("Maya Chen", 225.0, 305.0, "I love pre-seeding realistic meetings—it lets evaluators test AskFred, chapter jumping, and action items in the first 30 seconds."),
                ParsedSegment("Priya Nair", 305.0, 390.0, "Wait: looking at the upload modal, having 7 form fields visible at once feels heavy. Can we collapse optional fields like Tags and Channel under 'More options'?"),
                ParsedSegment("Chloe Bennett", 390.0, 468.0, "Good call. If we highlight just two primary tabs—'Upload File (.txt, .vtt, .srt, .json)' and 'Paste Transcript'—plus an auto-inferred title, upload takes two clicks.", True),
                ParsedSegment("Maya Chen", 468.0, 545.0, "What about the 'Add to Live Call' button in the top navbar? Users expect to see it, even if live bot capture is on our next milestone."),
                ParsedSegment("Priya Nair", 545.0, 622.0, "Let's keep the button visible with a crisp 'Beta / Coming Soon' modal explaining calendar bot scheduling while linking directly to instant transcript upload."),
                ParsedSegment("Chloe Bennett", 622.0, 705.0, "Also, check the contrast on our dark mode transcript timestamps—indigo-400 on slate-900 passed WCAG AA at 5.8:1."),
                ParsedSegment("Maya Chen", 705.0, 780.0, "Nice. One concern on the right-hand AskFred panel: new users might not know what to ask first."),
                ParsedSegment("Priya Nair", 780.0, 855.0, "We added three one-click quick prompt pills above the input: 'Summarize decisions', 'List blockers', and 'Draft follow-up email'.", True),
                ParsedSegment("Chloe Bennett", 855.0, 930.0, "I'll finalize the spacing tokens and export the empty-state illustrations by Thursday afternoon."),
                ParsedSegment("Priya Nair", 930.0, 995.0, "Awesome. Let's also run a quick 5-user usability check on Friday morning before locking the Figma components."),
                ParsedSegment("Maya Chen", 995.0, 1055.0, "Great session—this makes the first-time experience dramatically clearer and keeps activation front and center."),
            ],
            "insights": GeneratedMeetingInsights(
                summary_overview="Design critique addressed the 34% new-user drop-off in Onboarding v2. The team approved pre-seeding realistic sample meetings, simplifying the upload modal to two primary tabs with collapsed optional fields, and adding quick-prompt pills in AskFred.",
                summary_bullets=[
                    "Pre-seed new workspaces with rich sample meetings so evaluators experience AskFred and playback immediately.",
                    "Simplify upload modal to Upload File vs Paste Transcript tabs with auto-inferred titles and collapsed optional fields.",
                    "Keep 'Add to Live Call' visible with a clean Coming Soon modal that routes users to transcript upload.",
                    "Add AskFred quick-prompt pills ('Summarize decisions', 'List blockers', 'Draft follow-up email') to guide first queries.",
                ],
                sentiment="positive",
                chapters=[
                    GeneratedChapter("Onboarding Drop-Off & Sample Workspace", "Reviewed the 34% drop-off metric and approved pre-seeded sample meetings.", 0.0, 305.0),
                    GeneratedChapter("Upload Modal & Live Call Modal", "Simplified upload flow and designed the Coming Soon modal for Add to Live Call.", 305.0, 622.0),
                    GeneratedChapter("Dark Mode Contrast & AskFred Prompts", "Verified WCAG AA contrast and reviewed quick-prompt pills for AskFred.", 622.0, 990.0),
                ],
                action_items=[],
            ),
            "action_items": [
                ActionItemCreate(assignee_name="Chloe Bennett", description="Simplify upload modal to two primary tabs and collapse optional tags/channel fields", due_date="Wednesday", priority="high", source_timestamp_seconds=390.0),
                ActionItemCreate(assignee_name="Chloe Bennett", description="Finalize spacing tokens and export empty-state illustrations", due_date="Thursday", priority="medium", source_timestamp_seconds=855.0),
            ],
            "annotations": [
                (10, "comment", "Priya Nair", "Quick prompt pills cut time-to-first-value in user testing."),
            ],
            "ask_fred": [
                ("Why did 34% of signups drop off?", "Users dropped off before uploading or connecting their first meeting because an empty library table felt inactive [00:00] [01:05].", [0.0, 65.0]),
            ],
        },
        {
            "title": "Weekly Engineering Standup",
            "meeting_date": _dt_days_ago(6, 10, 0),
            "channel": "All Meetings",
            "tags": ["Engineering", "Standup", "Sprint"],
            "participants": [
                ParticipantInput(name="Liam O'Connor", email="liam@pulsemeet.io", role="Engineering Lead", avatar_color="#14b8a6"),
                ParticipantInput(name="Noah Brooks", email="noah@pulsemeet.io", role="Backend Engineer", avatar_color="#0ea5e9"),
                ParticipantInput(name="Sophia Patel", email="sophia@pulsemeet.io", role="Senior Frontend Engineer", avatar_color="#3b82f6"),
                ParticipantInput(name="David Kim", email="david@pulsemeet.io", role="Staff Frontend Engineer", avatar_color="#f59e0b"),
            ],
            "segments": [
                ParsedSegment("Liam O'Connor", 0.0, 42.0, "Morning team! Quick Monday standup—let's cover sprint velocity, open blockers, and this week's release train."),
                ParsedSegment("Noah Brooks", 42.0, 125.0, "I finished the SQLite foreign-key cascade migration and verified `PRAGMA foreign_keys=ON` across every connection pool session."),
                ParsedSegment("Liam O'Connor", 125.0, 182.0, "Nice—that tripped us up last month when orphaned annotations stayed behind after a meeting deletion."),
                ParsedSegment("Noah Brooks", 182.0, 265.0, "Yep, now deleting a meeting cascades cleanly to participants, segments, chapters, action items, annotations, and AskFred messages. Pytest suite is green."),
                ParsedSegment("Sophia Patel", 265.0, 355.0, "On frontend, I wrapped the waveform seekbar component and keyboard shortcuts (`Space` for play/pause, arrow keys for -10s/+10s)."),
                ParsedSegment("David Kim", 355.0, 430.0, "I hit one minor snag on the SRT parser edge case where Windows CRLF line endings had trailing spaces—Noah, did we cover that in backend tests?"),
                ParsedSegment("Noah Brooks", 430.0, 502.0, "Good flag! I'll add a CRLF SRT fixture to `test_api.py` today so we catch regressions automatically.", True),
                ParsedSegment("Sophia Patel", 502.0, 580.0, "Also, our export dropdown now supports Markdown, plain text, JSON, and browser print-to-PDF."),
                ParsedSegment("Liam O'Connor", 580.0, 655.0, "Any blockers on deploying the backend container with a persistent `/data/fireflies.db` volume?"),
                ParsedSegment("Noah Brooks", 655.0, 738.0, "Dockerfile is tested locally with `/data` mounted, though we should double-check write permissions for non-root containers before staging deploy.", True),
                ParsedSegment("David Kim", 738.0, 810.0, "I'll pair with Noah after lunch to test the Docker volume mount and verify seed idempotency across container restarts."),
                ParsedSegment("Sophia Patel", 810.0, 875.0, "Great, and once staging is up I'll run an end-to-end upload smoke test with our sample `.vtt` and `.json` files."),
                ParsedSegment("Noah Brooks", 875.0, 930.0, "I'll monitor the health endpoint and SQLite latency logs right after we push the staging image."),
                ParsedSegment("Liam O'Connor", 930.0, 990.0, "Sounds solid. Let's aim to cut the release candidate branch by Thursday 4 PM."),
            ],
            "insights": GeneratedMeetingInsights(
                summary_overview="Weekly engineering standup covered completed SQLite foreign-key cascade fixes, waveform seekbar keyboard shortcuts, and export formats. Two minor items were flagged: adding CRLF `.srt` test coverage and verifying `/data` volume permissions in Docker before Thursday's RC branch.",
                summary_bullets=[
                    "Noah completed SQLite `PRAGMA foreign_keys=ON` cascade verification across all child tables.",
                    "Sophia completed the waveform seekbar with `Space` and `-10s/+10s` shortcuts plus MD/TXT/JSON/PDF exports.",
                    "Noah will add a Windows CRLF `.srt` parser test case to prevent regressions.",
                    "David and Noah will verify Docker `/data/fireflies.db` persistence across restarts before Thursday's RC.",
                ],
                sentiment="neutral",
                chapters=[
                    GeneratedChapter("SQLite Cascades & Parser Fixes", "Verified foreign-key cascades and flagged CRLF SRT test coverage.", 0.0, 265.0),
                    GeneratedChapter("Player Shortcuts & Exports", "Reviewed waveform keyboard controls and multi-format export support.", 265.0, 580.0),
                    GeneratedChapter("Docker Volume & RC Timeline", "Planned Docker persistent volume testing ahead of Thursday's RC cut.", 580.0, 875.0),
                ],
                action_items=[],
            ),
            "action_items": [
                ActionItemCreate(assignee_name="Noah Brooks", description="Add Windows CRLF .srt parser test case to pytest suite", due_date="Today", priority="medium", source_timestamp_seconds=430.0),
                ActionItemCreate(assignee_name="David Kim", description="Pair with Noah to test Docker /data volume persistence across container restarts", due_date="Today", priority="high", source_timestamp_seconds=738.0),
            ],
            "annotations": [
                (6, "comment", "David Kim", "CRLF test case will save us from real-world Windows caption uploads."),
            ],
            "ask_fred": [
                ("Are there any deployment blockers?", "Noah noted checking write permissions for `/data/fireflies.db` inside the Docker volume before staging deployment [10:55].", [655.0]),
            ],
        },
        {
            "title": "Series A Investor Prep",
            "meeting_date": _dt_days_ago(9, 17, 0),
            "channel": "My Meetings",
            "tags": ["Leadership", "Fundraising", "Metrics"],
            "participants": [
                ParticipantInput(name="Maya Chen", email="maya@pulsemeet.io", role="VP of Product", avatar_color="#6366f1"),
                ParticipantInput(name="Jordan Blake", email="jordan@pulsemeet.io", role="CEO & Co-Founder", avatar_color="#10b981"),
                ParticipantInput(name="Priya Nair", email="priya@pulsemeet.io", role="Head of Design", avatar_color="#ec4899"),
            ],
            "segments": [
                ParsedSegment("Jordan Blake", 0.0, 72.0, "Let's tighten our Series A narrative before Monday's partner pitch. Investors are drilling into net dollar retention and weekly active teams."),
                ParsedSegment("Maya Chen", 72.0, 155.0, "Our latest cohort numbers are strong: NDR hit 124% in Q3, and teams using AskFred + Action Items retain at 91% after six months.", True),
                ParsedSegment("Jordan Blake", 155.0, 238.0, "91% six-month retention is our headline proof point. Let's put that on Slide 4 right under the product flywheel."),
                ParsedSegment("Priya Nair", 238.0, 320.0, "I'm polishing the live product walkthrough slides—should we show a 90-second video of transcript sync + AskFred or do a live click-through?"),
                ParsedSegment("Jordan Blake", 320.0, 398.0, "Live click-through feels way more credible, as long as we use a pre-seeded workspace with crisp sample data and zero latency."),
                ParsedSegment("Maya Chen", 398.0, 485.0, "We should also be ready for the AI gross-margin question. Our hybrid architecture runs deterministic extraction for routine structure and routes only complex synthesis to LLMs."),
                ParsedSegment("Jordan Blake", 485.0, 560.0, "That's a huge differentiator—predictable unit economics plus offline resilience. Make sure we include the unit-cost slide in the appendix.", True),
                ParsedSegment("Priya Nair", 560.0, 640.0, "Got it. What about competitive positioning against generic transcription tools?"),
                ParsedSegment("Maya Chen", 640.0, 728.0, "Generic tools stop at raw text. We turn conversations into a searchable workspace—speaker talk-time ratios, chapter timelines, tracked tasks, and cited Q&A."),
                ParsedSegment("Jordan Blake", 728.0, 815.0, "I'll rehearse the full 18-minute deck tomorrow at 2 PM. Maya, can you verify the Q3 ARR bridge numbers with finance before noon?"),
                ParsedSegment("Maya Chen", 815.0, 890.0, "On it—I'll reconcile the ARR bridge with finance by 11 AM tomorrow and drop the final CSV in the data room."),
                ParsedSegment("Priya Nair", 890.0, 960.0, "And I'll export the updated Slide 4 retention chart and appendix product mockups tonight."),
                ParsedSegment("Jordan Blake", 960.0, 1020.0, "Let's also prepare two backup slides on enterprise security controls and SOC 2 readiness in case partners ask."),
                ParsedSegment("Maya Chen", 1020.0, 1080.0, "Smart call—I'll pull our Acme Corp pilot highlights into the security appendix slide by tomorrow afternoon."),
            ],
            "insights": GeneratedMeetingInsights(
                summary_overview="Leadership aligned on the Series A pitch deck ahead of Monday's partner meeting. Key highlights include spotlighting 124% NDR and 91% six-month retention on Slide 4, running a live pre-seeded workspace demo, and emphasizing hybrid deterministic+LLM unit economics.",
                summary_bullets=[
                    "Q3 NDR reached 124% and teams adopting AskFred + Action Items show 91% six-month retention.",
                    "Decided to run a live click-through demo using a pre-seeded workspace rather than a pre-recorded video.",
                    "Highlight hybrid deterministic + LLM architecture in the appendix to address AI gross margins.",
                    "Position against generic transcription by emphasizing searchable workflow: talk-time, chapters, tasks, and cited Q&A.",
                ],
                sentiment="positive",
                chapters=[
                    GeneratedChapter("Retention Metrics & Slide 4", "Aligned on showcasing 124% NDR and 91% 6-month retention.", 0.0, 238.0),
                    GeneratedChapter("Live Demo & AI Unit Economics", "Chose live demo over video and detailed hybrid deterministic+LLM margins.", 238.0, 560.0),
                    GeneratedChapter("Competitive Positioning & Rehearsal", "Sharpened differentiation and assigned finance data room prep.", 560.0, 960.0),
                ],
                action_items=[],
            ),
            "action_items": [
                ActionItemCreate(assignee_name="Maya Chen", description="Reconcile Q3 ARR bridge with finance and upload final CSV to data room", due_date="Tomorrow", priority="high", source_timestamp_seconds=815.0),
                ActionItemCreate(assignee_name="Priya Nair", description="Export updated Slide 4 retention chart and appendix product mockups", due_date="Tonight", priority="high", source_timestamp_seconds=890.0),
                ActionItemCreate(assignee_name="Jordan Blake", description="Run full 18-minute partner pitch deck rehearsal", due_date="Tomorrow", priority="medium", source_timestamp_seconds=728.0),
            ],
            "annotations": [
                (1, "soundbite", "Jordan Blake", "91% six-month retention when teams use AskFred + Action Items."),
            ],
            "ask_fred": [
                ("What retention metrics were highlighted for the pitch?", "Q3 net dollar retention hit 124%, and teams using AskFred and Action Items retain at 91% after six months [01:12].", [72.0]),
            ],
        },
    ]


def seed_database(db: Session) -> bool:
    """Idempotently populate 6 realistic meetings if the database has no meetings yet."""
    existing_count = db.scalar(select(func.count(Meeting.id))) or 0
    if existing_count > 0:
        return False

    for spec in _seed_meetings_payload():
        meeting = build_meeting_record(
            db,
            title=spec["title"],
            meeting_date=spec["meeting_date"],
            channel=spec["channel"],
            source_type="seed",
            segments=spec["segments"],
            provided_participants=spec["participants"],
            tag_names=spec["tags"],
            precomputed_insights=spec["insights"],
            explicit_action_items=spec["action_items"],
        )

        # Attach pre-seeded annotations by segment index
        ordered_segments = sorted(meeting.transcript_segments, key=lambda s: s.sequence_order)
        for seg_idx, kind, author, content in spec.get("annotations", []):
            if 0 <= seg_idx < len(ordered_segments):
                db.add(
                    SegmentAnnotation(
                        meeting_id=meeting.id,
                        segment_id=ordered_segments[seg_idx].id,
                        kind=kind,
                        author_name=author,
                        content=content,
                    )
                )

        # Attach pre-seeded AskFred conversation history
        for question, answer, cite_timestamps in spec.get("ask_fred", []):
            db.add(
                AskFredMessage(
                    meeting_id=meeting.id,
                    role="user",
                    content=question,
                    citations=[],
                )
            )
            citations = []
            for ts in cite_timestamps:
                nearest = min(ordered_segments, key=lambda s: abs(s.start_time_seconds - ts))
                citations.append(
                    {
                        "timestamp_seconds": round(nearest.start_time_seconds, 1),
                        "timestamp_label": format_timestamp(nearest.start_time_seconds),
                        "speaker_name": nearest.speaker_name,
                        "excerpt": nearest.text[:120] + ("..." if len(nearest.text) > 120 else ""),
                        "segment_id": nearest.id,
                    }
                )
            db.add(
                AskFredMessage(
                    meeting_id=meeting.id,
                    role="assistant",
                    content=answer,
                    citations=citations,
                )
            )

        db.commit()

    return True
