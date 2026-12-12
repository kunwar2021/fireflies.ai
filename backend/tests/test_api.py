from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.orm import sessionmaker

from app.core import config, database
from app.main import create_app
from app.models.meeting import (
    ActionItem,
    AskFredMessage,
    Chapter,
    Meeting,
    Participant,
    SegmentAnnotation,
    TranscriptSegment,
    meeting_tags,
)
from app.seed.seed_data import seed_database
from app.services.transcript_parser import compute_participant_stats, parse_transcript

SAMPLES_DIR = Path(__file__).resolve().parent.parent / "samples"


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_fireflies.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    config.get_settings.cache_clear()

    test_engine = database.create_app_engine(db_url)
    TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    monkeypatch.setattr(database, "engine", test_engine)
    monkeypatch.setattr(database, "SessionLocal", TestSessionLocal)

    import app.main as main_module

    monkeypatch.setattr(main_module, "SessionLocal", TestSessionLocal)
    monkeypatch.setattr(main_module, "init_db", lambda: database.init_db(test_engine))

    app = create_app()

    def _override_get_db():
        db = TestSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[database.get_db] = _override_get_db

    with TestClient(app) as test_client:
        test_client._session_factory = TestSessionLocal  # type: ignore[attr-defined]
        yield test_client

    test_engine.dispose()
    config.get_settings.cache_clear()


def test_health_endpoint(client: TestClient) -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"
    assert data["ai_mode"] == "deterministic"


def test_seeded_meetings_and_idempotency(client: TestClient) -> None:
    resp = client.get("/api/meetings")
    assert resp.status_code == 200
    meetings = resp.json()
    assert len(meetings) == 6

    for item in meetings:
        assert 14 <= item["segment_count"] <= 20
        assert item["speaker_count"] >= 3
        assert item["duration_seconds"] > 0

    # Re-running seed_database must not duplicate rows
    with client._session_factory() as db:  # type: ignore[attr-defined]
        seeded_again = seed_database(db)
        assert seeded_again is False
        assert len(db.scalars(select(Meeting)).all()) == 6


def test_meetings_filters_and_sorting(client: TestClient) -> None:
    # Channel filter
    uploads_only = client.get("/api/meetings", params={"channel": "All Meetings"}).json()
    assert len(uploads_only) == 6  # "All Meetings" acts as all

    my_meetings = client.get("/api/meetings", params={"channel": "My Meetings"}).json()
    assert len(my_meetings) == 4

    # Participant filter
    elena_meetings = client.get("/api/meetings", params={"participant": "Elena"}).json()
    assert len(elena_meetings) == 1
    assert "Acme Corp" in elena_meetings[0]["title"]

    # Tag filter
    eng_meetings = client.get("/api/meetings", params={"tag": "Engineering"}).json()
    assert len(eng_meetings) == 2

    # Sort by oldest vs recent vs duration
    recent = client.get("/api/meetings", params={"sort": "recent"}).json()
    oldest = client.get("/api/meetings", params={"sort": "oldest"}).json()
    by_dur = client.get("/api/meetings", params={"sort": "duration"}).json()

    assert recent[0]["id"] == oldest[-1]["id"]
    durations = [m["duration_seconds"] for m in by_dur]
    assert durations == sorted(durations, reverse=True)

    # Tags summary endpoint
    tags_resp = client.get("/api/tags")
    assert tags_resp.status_code == 200
    assert any(t["name"] == "Engineering" and t["meeting_count"] == 2 for t in tags_resp.json())

    # Search q + date_from/date_to filters
    q_resp = client.get("/api/meetings", params={"q": "Investor"}).json()
    assert len(q_resp) == 1
    assert "Series A" in q_resp[0]["title"]

    date_str = q_resp[0]["meeting_date"][:10]
    date_filtered = client.get(
        "/api/meetings",
        params={"date_from": date_str, "date_to": date_str},
    ).json()
    assert any(m["id"] == q_resp[0]["id"] for m in date_filtered)

    bad_date = client.get("/api/meetings", params={"date_from": "not-a-date"})
    assert bad_date.status_code == 400


def test_manual_create_with_untimestamped_transcript(client: TestClient) -> None:
    payload = {
        "title": "Architecture Kickoff",
        "channel": "My Meetings",
        "tags": ["Architecture", "Planning"],
        "participants": [
            {"name": "Alice", "role": "Tech Lead"},
            {"name": "Bob", "role": "Backend Dev"},
        ],
        "transcript_text": (
            "Alice: Welcome to the architecture kickoff. We need to finalize our caching strategy today.\n"
            "Bob: I'll benchmark Redis versus in-memory LRU caching by Friday so we have concrete numbers.\n"
            "Alice: Great, let's ship the benchmark report before next sprint."
        ),
    }
    resp = client.post("/api/meetings", json=payload)
    assert resp.status_code == 201
    detail = resp.json()
    assert detail["title"] == "Architecture Kickoff"
    assert detail["source_type"] == "manual"
    assert len(detail["transcript_segments"]) == 3
    assert detail["transcript_segments"][0]["start_time_seconds"] == 0.0
    assert detail["transcript_segments"][1]["start_time_seconds"] > 0.0
    assert detail["duration_seconds"] > 0
    assert len(detail["action_items"]) >= 1
    assert len(detail["chapters"]) >= 1


def test_upload_txt_vtt_srt_json_and_pasted_formats(client: TestClient) -> None:
    # 1. Sample .txt
    with (SAMPLES_DIR / "product-sync.txt").open("rb") as fh:
        r_txt = client.post(
            "/api/meetings/upload",
            files={"file": ("product-sync.txt", fh, "text/plain")},
            data={"tags": "Mobile, Release", "channel": "Uploads"},
        )
    assert r_txt.status_code == 201
    d_txt = r_txt.json()
    assert d_txt["title"] == "Product Sync"
    assert len(d_txt["transcript_segments"]) == 6
    assert {t["name"] for t in d_txt["tags"]} == {"Mobile", "Release"}

    # 2. Sample .vtt
    with (SAMPLES_DIR / "customer-call.vtt").open("rb") as fh:
        r_vtt = client.post(
            "/api/meetings/upload",
            files={"file": ("customer-call.vtt", fh, "text/vtt")},
            data={"title": "Northstar Customer Check-in"},
        )
    assert r_vtt.status_code == 201
    d_vtt = r_vtt.json()
    assert d_vtt["title"] == "Northstar Customer Check-in"
    assert {p["name"] for p in d_vtt["participants"]} == {"Maya Chen", "Alex Rivera"}

    # 3. Sample .json
    with (SAMPLES_DIR / "sprint-retro.json").open("rb") as fh:
        r_json = client.post(
            "/api/meetings/upload",
            files={"file": ("sprint-retro.json", fh, "application/json")},
        )
    assert r_json.status_code == 201
    assert len(r_json.json()["transcript_segments"]) == 5

    # 4. CRLF .srt upload
    srt_content = (
        "1\r\n00:00:00,000 --> 00:00:12,500\r\nElena: Let's review the Q4 SLA targets.\r\n\r\n"
        "2\r\n00:00:12,500 --> 00:00:25,000\r\nMarcus: Uptime reached 99.98% this month.\r\n"
    ).encode("utf-8")
    r_srt = client.post(
        "/api/meetings/upload",
        files={"file": ("sla-review.srt", srt_content, "application/x-subrip")},
    )
    assert r_srt.status_code == 201
    d_srt = r_srt.json()
    assert len(d_srt["transcript_segments"]) == 2
    assert d_srt["duration_seconds"] == 25

    # 5. Pasted raw text with mixed speaker timestamp formats
    r_paste = client.post(
        "/api/meetings/upload",
        data={
            "title": "Pasted Sync",
            "transcript_text": (
                "Alice (00:00): Starting the database review.\n"
                "00:20 - Bob: We should add an index on meeting_id.\n"
                "Alice (00:50): Agreed, I'll open that migration today."
            ),
        },
    )
    assert r_paste.status_code == 201
    assert len(r_paste.json()["transcript_segments"]) == 3

    # 6. Error cases
    r_empty = client.post("/api/meetings/upload", data={"title": "Empty"})
    assert r_empty.status_code == 400

    r_bad_json = client.post(
        "/api/meetings/upload",
        files={"file": ("broken.json", b"{not valid json", "application/json")},
    )
    assert r_bad_json.status_code == 400


def test_speaker_talk_time_math() -> None:
    transcript = (
        "[00:00] Alice: First long monologue.\n"
        "[00:30] Bob: Short reply.\n"
        "[00:40] Alice: Closing statement.\n"
    )
    segments = parse_transcript(transcript)
    # Force explicit end for last segment by checking parser directly on JSON
    json_segments = parse_transcript(
        '[{"speaker": "Alice", "start": 0, "end": 30, "text": "Part one"}, '
        '{"speaker": "Bob", "start": 30, "end": 40, "text": "Reply"}]'
    )
    stats, duration = compute_participant_stats(json_segments)
    assert duration == 40
    by_name = {s.name: s for s in stats}
    assert by_name["Alice"].talk_time_seconds == 30.0
    assert by_name["Bob"].talk_time_seconds == 10.0
    assert by_name["Alice"].talk_percentage == 75.0
    assert by_name["Bob"].talk_percentage == 25.0
    assert len(segments) == 3


def test_update_meeting_and_cascade_delete(client: TestClient) -> None:
    created = client.post(
        "/api/meetings",
        json={
            "title": "Temp Cascade Meeting",
            "channel": "My Meetings",
            "tags": ["Temp", "Testing"],
            "transcript_text": "[00:00] Alice: We will verify cascade deletes.\n[00:15] Bob: I'll check SQLite pragmas.",
        },
    ).json()
    meeting_id = created["id"]
    seg_id = created["transcript_segments"][0]["id"]

    # Add annotation & AskFred history so all child tables are populated
    client.post(
        f"/api/segments/{seg_id}/annotations",
        json={"kind": "comment", "author_name": "Alice", "content": "Important check"},
    )
    client.post(f"/api/meetings/{meeting_id}/ask", json={"question": "What will Bob check?"})

    # Update title, channel, tags, and participants
    patch_resp = client.patch(
        f"/api/meetings/{meeting_id}",
        json={
            "title": "Updated Cascade Meeting",
            "channel": "Uploads",
            "tags": ["Verified"],
            "participants": [
                {"name": "Alice", "role": "Host"},
                {"name": "Charlie", "role": "Observer"},
            ],
        },
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["title"] == "Updated Cascade Meeting"
    assert "Temp Cascade Meeting" not in updated["summary_overview"]
    assert "Updated Cascade Meeting" in updated["summary_overview"]

    prefix_patch = client.patch(
        f"/api/meetings/{meeting_id}",
        json={"title": "Updated Cascade Meeting v2"},
    )
    assert prefix_patch.status_code == 200
    assert "Updated Cascade Meeting v2 v2" not in prefix_patch.json()["summary_overview"]
    assert "Updated Cascade Meeting v2" in prefix_patch.json()["summary_overview"]
    assert updated["channel"] == "Uploads"
    assert [t["name"] for t in updated["tags"]] == ["Verified"]
    p_by_name = {p["name"]: p for p in updated["participants"]}
    assert p_by_name["Alice"]["talk_time_seconds"] == 15.0  # preserved
    assert p_by_name["Charlie"]["talk_time_seconds"] == 0.0

    # Delete meeting and verify ON DELETE CASCADE wiped every child table
    del_resp = client.delete(f"/api/meetings/{meeting_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    assert client.get(f"/api/meetings/{meeting_id}").status_code == 404

    with client._session_factory() as db:  # type: ignore[attr-defined]
        fk_state = db.execute(text("PRAGMA foreign_keys")).scalar()
        assert fk_state == 1
        assert db.scalars(select(Participant).where(Participant.meeting_id == meeting_id)).all() == []
        assert db.scalars(select(TranscriptSegment).where(TranscriptSegment.meeting_id == meeting_id)).all() == []
        assert db.scalars(select(Chapter).where(Chapter.meeting_id == meeting_id)).all() == []
        assert db.scalars(select(ActionItem).where(ActionItem.meeting_id == meeting_id)).all() == []
        assert db.scalars(select(SegmentAnnotation).where(SegmentAnnotation.meeting_id == meeting_id)).all() == []
        assert db.scalars(select(AskFredMessage).where(AskFredMessage.meeting_id == meeting_id)).all() == []
        mt_rows = db.execute(
            select(meeting_tags).where(meeting_tags.c.meeting_id == meeting_id)
        ).all()
        assert mt_rows == []


def test_action_items_and_segment_annotations_crud(client: TestClient) -> None:
    meeting = client.get("/api/meetings").json()[0]
    meeting_id = meeting["id"]
    detail = client.get(f"/api/meetings/{meeting_id}").json()
    segment_id = detail["transcript_segments"][0]["id"]

    # Create action item
    create_ai = client.post(
        f"/api/meetings/{meeting_id}/action-items",
        json={
            "assignee_name": "Maya Chen",
            "description": "Publish API contract docs",
            "due_date": "Friday",
            "priority": "high",
            "source_timestamp_seconds": 12.0,
        },
    )
    assert create_ai.status_code == 201
    ai_id = create_ai.json()["id"]

    # Update action item
    patch_ai = client.patch(
        f"/api/action-items/{ai_id}",
        json={"is_completed": True, "priority": "low"},
    )
    assert patch_ai.status_code == 200
    assert patch_ai.json()["is_completed"] is True
    assert patch_ai.json()["priority"] == "low"

    # Delete action item
    del_ai = client.delete(f"/api/action-items/{ai_id}")
    assert del_ai.status_code == 200

    # Segment highlight toggle and explicit update
    hi_on = client.patch(f"/api/segments/{segment_id}/highlight", json={"is_highlighted": False})
    assert hi_on.status_code == 200
    assert hi_on.json()["is_highlighted"] is False

    hi_toggle = client.patch(f"/api/segments/{segment_id}/highlight")
    assert hi_toggle.status_code == 200
    assert hi_toggle.json()["is_highlighted"] is True

    # Segment annotations (comment + soundbite)
    ann_resp = client.post(
        f"/api/segments/{segment_id}/annotations",
        json={"kind": "soundbite", "author_name": "Reviewer", "content": "Great quote!"},
    )
    assert ann_resp.status_code == 201
    ann_id = ann_resp.json()["id"]

    del_ann = client.delete(f"/api/annotations/{ann_id}")
    assert del_ann.status_code == 200


def test_global_search_exports_and_ask_fred(client: TestClient) -> None:
    # Global search
    search_resp = client.get("/api/search", params={"q": "SCIM"})
    assert search_resp.status_code == 200
    search_data = search_resp.json()
    assert len(search_data["segments"]) >= 1
    assert search_data["segments"][0]["start_time_seconds"] > 0

    empty_search = client.get("/api/search", params={"q": "   "})
    assert empty_search.status_code == 200
    assert empty_search.json()["meetings"] == []

    meeting_id = search_data["segments"][0]["meeting_id"]

    # Exports
    md_resp = client.get(f"/api/meetings/{meeting_id}/export", params={"format": "md"})
    assert md_resp.status_code == 200
    assert "text/markdown" in md_resp.headers["content-type"]
    assert "## Transcript" in md_resp.text

    txt_resp = client.get(f"/api/meetings/{meeting_id}/export", params={"format": "txt"})
    assert txt_resp.status_code == 200
    assert "text/plain" in txt_resp.headers["content-type"]
    assert "TRANSCRIPT" in txt_resp.text

    json_resp = client.get(f"/api/meetings/{meeting_id}/export", params={"format": "json"})
    assert json_resp.status_code == 200
    assert json_resp.json()["id"] == meeting_id

    # AskFred quick prompts & history
    history_before = client.get(f"/api/meetings/{meeting_id}/ask").json()
    for prompt in ("Summarize decisions", "List blockers", "Draft follow-up email"):
        ask_resp = client.post(f"/api/meetings/{meeting_id}/ask", json={"question": prompt})
        assert ask_resp.status_code == 200
        ask_data = ask_resp.json()
        assert ask_data["role"] == "assistant"
        assert "[" in ask_data["content"] and "]" in ask_data["content"]
        assert len(ask_data["citations"]) >= 1

    history_after = client.get(f"/api/meetings/{meeting_id}/ask").json()
    assert len(history_after) == len(history_before) + 6


def test_llm_mode_clamping_and_fallback(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import llm_client

    monkeypatch.setenv("GEMINI_API_KEY", "test-dummy-key")
    config.get_settings.cache_clear()
    assert client.get("/api/health").json()["ai_mode"] == "llm"

    # Mock Gemini returning out-of-range chapter timestamp to verify clamping to meeting duration
    def _mock_gemini(_key: str, _sys: str, _user: str) -> str:
        return (
            '{"summary_overview": "LLM summary.", "summary_bullets": ["Point 1"], '
            '"sentiment": "positive", '
            '"chapters": [{"title": "Intro", "summary": "Kickoff", "start_time_seconds": 0, "end_time_seconds": 9999}], '
            '"action_items": [{"assignee_name": "Alice", "description": "Send report", "due_date": "Friday", "priority": "high", "source_timestamp_seconds": 5000}]}'
        )

    monkeypatch.setattr(llm_client, "_call_gemini", _mock_gemini)
    resp = client.post(
        "/api/meetings",
        json={
            "title": "LLM Clamping Test",
            "transcript_text": "[00:00] Alice: Hello team.\n[00:10] Bob: Ready to start.",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["summary_overview"] == "LLM summary."
    assert data["chapters"][0]["end_time_seconds"] <= max(data["duration_seconds"], 1)
    assert data["action_items"][0]["source_timestamp_seconds"] <= max(data["duration_seconds"], 1)

    # Verify fallback when LLM call fails with HTTPError
    import httpx

    def _failing_gemini(_key: str, _sys: str, _user: str) -> str:
        raise httpx.ConnectError("simulated network outage")

    monkeypatch.setattr(llm_client, "_call_gemini", _failing_gemini)
    ask_resp = client.post(f"/api/meetings/{data['id']}/ask", json={"question": "What did Bob say?"})
    assert ask_resp.status_code == 200
    assert "Bob" in ask_resp.json()["content"]
    config.get_settings.cache_clear()


def test_ask_fred_unmentioned_topic_and_launch_date(client: TestClient) -> None:
    transcript = "\n".join([
        "[00:00] Elena Lin: Let's get started. The goal today is to lock the launch plan for the mobile app.",
        "[00:21] Samir Patel: One crashes the app on older phones, so it has to be fixed before launch.",
        "[00:29] Elena Lin: Then we move the launch to next Tuesday. Is everyone fine with that?",
        "[00:55] Elena Lin: What about the budget for launch ads?",
        "[01:01] Priya Nair: We have approval for the social campaign, but not for video ads.",
    ])
    resp = client.post(
        "/api/meetings",
        json={"title": "Mobile Launch Sync", "transcript_text": transcript},
    )
    assert resp.status_code == 201
    mid = resp.json()["id"]

    launch_q = client.post(f"/api/meetings/{mid}/ask", json={"question": "When is the launch?"})
    assert launch_q.status_code == 200
    launch_data = launch_q.json()
    assert "next Tuesday" in launch_data["content"]
    assert launch_data["citations"][0]["timestamp_label"] == "00:29"

    salary_q = client.post(f"/api/meetings/{mid}/ask", json={"question": "What is the salary budget?"})
    assert salary_q.status_code == 200
    salary_data = salary_q.json()
    assert "wasn't discussed" not in salary_data["content"].lower()
    assert "closest related lines" in salary_data["content"].lower()
    assert "salary" in salary_data["content"].lower()
    assert "00:55" in salary_data["content"]
    assert len(salary_data["citations"]) >= 1

    k8s_q = client.post(f"/api/meetings/{mid}/ask", json={"question": "What is the Kubernetes cluster size?"})
    assert k8s_q.status_code == 200
    k8s_data = k8s_q.json()
    assert "kubernetes" in k8s_data["content"].lower()
    assert "kubernet " not in k8s_data["content"].lower()
    assert k8s_data["citations"] == []


def test_utc_datetimes_and_gemini_model_setting(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import llm_client

    created = client.post(
        "/api/meetings",
        json={
            "title": "UTC Timestamp Check",
            "transcript_text": "[00:00] Elena Lin: Testing UTC serialization.",
        },
    )
    assert created.status_code == 201
    payload = created.json()
    for field in ("meeting_date", "created_at", "updated_at"):
        assert payload[field].endswith("Z") or payload[field].endswith("+00:00")

    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.8-flash")
    config.get_settings.cache_clear()
    assert config.get_settings().gemini_model == "gemini-3.8-flash"

    captured_urls: list[str] = []

    class _FakeResp:
        def __init__(self, status_code: int = 200, text: str | None = None):
            self.status_code = status_code
            self._text = text or (
                '{"answer": "The launch is next Tuesday [00:29].", "citations": [{"timestamp_seconds": 29, "speaker_name": "Elena Lin", "excerpt": "Then we move the launch to next Tuesday."}]}'
            )

        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict:
            return {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": self._text
                                }
                            ]
                        }
                    }
                ]
            }

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url: str, json: dict, headers: dict | None = None):
            captured_urls.append(url)
            if "gemini-3.8-flash" in url and len(captured_urls) == 1:
                return _FakeResp(status_code=200)
            return _FakeResp()

    monkeypatch.setattr(llm_client.httpx, "Client", _FakeClient)
    out = llm_client._call_gemini("dummy-key", "sys", "usr")
    assert "next Tuesday" in out
    assert "models/gemini-3.8-flash:generateContent" in captured_urls[0]

    # Verify automatic failover from 503 overloaded primary model to gemini-3.6-flash
    failover_urls: list[str] = []

    class _FailoverClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url: str, json: dict, headers: dict | None = None):
            failover_urls.append(url)
            if "gemini-3.8-flash" in url:
                return _FakeResp(status_code=503)
            return _FakeResp(status_code=200)

    monkeypatch.setattr(llm_client.httpx, "Client", _FailoverClient)
    out_failover = llm_client._call_gemini("dummy-key", "sys", "usr")
    assert "next Tuesday" in out_failover
    assert "gemini-3.8-flash" in failover_urls[0]
    assert "gemini-3.5-flash-lite" in failover_urls[1]
    config.get_settings.cache_clear()


def test_upload_rejects_bad_extension_and_binary_file(client: TestClient) -> None:
    bad_ext = client.post(
        "/api/meetings/upload",
        data={"title": "Bad PDF Upload"},
        files={"file": ("notes.pdf", b"%PDF-1.4 sample content", "application/pdf")},
    )
    assert bad_ext.status_code == 400
    assert "Unsupported file type" in bad_ext.json()["detail"]

    bad_utf8 = client.post(
        "/api/meetings/upload",
        data={"title": "Invalid UTF8 Upload"},
        files={"file": ("broken.txt", b"\xff\xfe\x00\x01binary", "text/plain")},
    )
    assert bad_utf8.status_code == 400
    assert "UTF-8" in bad_utf8.json()["detail"]


def test_ask_fred_temporal_schedule_query(client: TestClient) -> None:
    meetings = client.get("/api/meetings", params={"q": "Q4 Product Roadmap Sync"}).json()
    assert meetings
    q4_id = meetings[0]["id"]

    res = client.post(
        f"/api/meetings/{q4_id}/ask",
        json={"question": "When was SCIM scheduled?"},
    )
    assert res.status_code == 200
    data = res.json()
    assert "wasn't discussed" not in data["content"].lower()
    assert "november" in data["content"].lower()
    assert len(data["citations"]) >= 1


def test_ask_fred_partial_match_closest_related_lines(client: TestClient) -> None:
    transcript = "\n".join([
        "[00:00] Elena Lin: Let's get started. The goal today is to lock the launch plan for the mobile app.",
        "[00:08] Samir Patel: The build is mostly ready. Two bugs are still open on the login screen.",
        "[00:15] Priya Nair: How serious are they? We announced Friday to the waitlist.",
        "[00:21] Samir Patel: One crashes the app on older phones, so it has to be fixed before launch.",
        "[00:29] Elena Lin: Then we move the launch to next Tuesday. Is everyone fine with that?",
        "[00:36] Priya Nair: Yes. I will email the waitlist about the new date today.",
        "[00:42] Samir Patel: I will fix the login crash by Friday.",
        "[00:48] Arjun Mehta: Testing needs one more day after that. I will run the tests on Monday.",
        "[00:55] Elena Lin: What about the budget for launch ads?",
        "[01:01] Priya Nair: We have approval for the social campaign, but not for video ads.",
        "[01:07] Arjun Mehta: Analytics is not set up yet. We won't see sign-ups without it.",
        "[01:13] Elena Lin: I will ask the data team to add sign-up tracking this week.",
        "[01:19] Samir Patel: Support should also get a short list of known issues.",
        "[01:25] Arjun Mehta: I can take that. I will share it on Monday.",
        "[01:31] Elena Lin: Great. Launch is Tuesday, login crash first. Thanks everyone.",
    ])
    resp = client.post(
        "/api/meetings",
        json={"title": "Mobile Launch Plan", "transcript_text": transcript},
    )
    assert resp.status_code == 201
    mid = resp.json()["id"]

    cases = [
        ("What is the new release date?", ("00:36", "00:29")),
        ("Did they postpone the launch?", ("00:29",)),
        ("What did Samir promise?", ("00:42", "login crash")),
        ("Who is handling support?", ("01:19", "01:25", "Arjun Mehta")),
    ]
    for question, expected_snippets in cases:
        res = client.post(f"/api/meetings/{mid}/ask", json={"question": question})
        assert res.status_code == 200
        body = res.json()
        lowered = body["content"].lower()
        assert "wasn't discussed" not in lowered
        assert "not discussed" not in lowered
        assert "closest related lines" in lowered
        assert len(body["citations"]) >= 1
        for snippet in expected_snippets:
            assert snippet.lower() in lowered

    unrelated = client.post(
        f"/api/meetings/{mid}/ask",
        json={"question": "What is the office parking fee?"},
    )
    assert unrelated.status_code == 200
    assert "wasn't discussed" in unrelated.json()["content"].lower()
    assert unrelated.json()["citations"] == []


def test_long_transcript_passes_segments_past_120_to_llm(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import config
    from app.services import llm_client

    monkeypatch.setenv("GEMINI_API_KEY", "dummy-test-key")
    config.get_settings.cache_clear()
    captured_prompts: list[str] = []

    def _mock_gemini(_key: str, _sys: str, user_prompt: str) -> str:
        captured_prompts.append(user_prompt)
        if '"summary_overview"' in user_prompt or "Total duration_seconds" in user_prompt:
            return (
                '{"summary_overview": "Long call summary.", "summary_bullets": ["Redis TTL updated."], '
                '"sentiment": "neutral", "chapters": [{"title": "Cache", "summary": "Redis TTL.", '
                '"start_time_seconds": 0, "end_time_seconds": 400}], "action_items": []}'
            )
        return (
            '{"answer": "Redis cache TTL is 900 seconds [05:58].", '
            '"citations": [{"timestamp_seconds": 358, "speaker_name": "Elena Lin", "excerpt": "Redis cache TTL is 900 seconds."}]}'
        )

    monkeypatch.setattr(llm_client, "_call_gemini", _mock_gemini)

    lines = [
        f"[{i * 2 // 60:02d}:{i * 2 % 60:02d}] Elena Lin: "
        + ("Redis cache TTL is 900 seconds." if i == 179 else f"Routine status update line {i + 1}.")
        for i in range(200)
    ]
    created = client.post(
        "/api/meetings",
        json={"title": "Long Call Limit Check", "transcript_text": "\n".join(lines)},
    )
    assert created.status_code == 201
    mid = created.json()["id"]

    ask_resp = client.post(
        f"/api/meetings/{mid}/ask",
        json={"question": "What is the Redis cache TTL?"},
    )
    assert ask_resp.status_code == 200
    assert "900 seconds" in ask_resp.json()["content"]
    assert len(captured_prompts) == 2
    assert "Redis cache TTL is 900 seconds." in captured_prompts[0]
    assert "Redis cache TTL is 900 seconds." in captured_prompts[1]
    config.get_settings.cache_clear()
