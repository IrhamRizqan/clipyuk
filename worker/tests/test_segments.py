from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image

from clipyuk_worker.segments import (
    build_contact_sheet,
    fetch_all_candidates,
    fetch_youtube_segment,
    slice_local_segment,
    transcribe_segment,
)


def fake_whisper_transcriber(video_path: Path, model_size: str) -> dict:
    return {
        "language": "id",
        "durationSec": 3.0,
        "words": [
            {"text": "Verrel", "start": 0.4, "end": 0.8},
            {"text": "Bramasta", "start": 0.85, "end": 1.35},
        ],
    }


def test_slice_local_segment_and_build_contact_sheet(tmp_path: Path, make_test_video):
    src = make_test_video(tmp_path, "src.mp4", duration_sec=8.0)
    seg = slice_local_segment(src, start_sec=1.0, end_sec=5.0, output_path=tmp_path / "seg.mp4")
    assert seg.exists()
    sheet = build_contact_sheet(seg, tmp_path / "contact-sheet.jpg", interval_sec=1.0, columns=2)
    assert sheet.exists()
    with Image.open(sheet) as img:
        assert img.width > 0 and img.height > 0


def test_transcribe_segment_writes_word_level_json(tmp_path: Path, make_test_video):
    seg = make_test_video(tmp_path, "seg.mp4", duration_sec=3.0)
    out = tmp_path / "words.json"
    result = transcribe_segment(seg, out, transcriber=fake_whisper_transcriber)
    data = json.loads(out.read_text(encoding="utf-8"))
    assert result["language"] == "id"
    assert data["language"] == "id"
    assert data["words"] == [
        {"text": "Verrel", "start": 0.4, "end": 0.8},
        {"text": "Bramasta", "start": 0.85, "end": 1.35},
    ]


def test_fetch_all_candidates_populates_segments_directory(tmp_path: Path, make_test_video):
    src = make_test_video(tmp_path, "local.mp4", duration_sec=10.0)
    (tmp_path / "source.json").write_text(
        json.dumps({"type": "local-file", "localPath": str(src), "durationSec": 10.0}),
        encoding="utf-8",
    )
    (tmp_path / "candidates.json").write_text(
        json.dumps({"candidates": [{"id": "cand-1", "startSec": 2.0, "endSec": 6.0}]}),
        encoding="utf-8",
    )
    results = fetch_all_candidates(tmp_path, padding_sec=1.0, transcriber=fake_whisper_transcriber)
    assert len(results) == 1
    seg_dir = tmp_path / "segments" / "cand-1"
    assert (seg_dir / "clip.mp4").exists()
    assert (seg_dir / "words.json").exists()
    assert (seg_dir / "contact-sheet.jpg").exists()


def test_fetch_youtube_segment_invokes_runner_and_creates_mp4(tmp_path: Path, make_test_video):
    sample = make_test_video(tmp_path, "yt_stub.mp4", duration_sec=4.0)

    def fake_yt_runner(url: str, start: float, end: float, out_path: Path) -> None:
        assert start == 10.0 and end == 20.0
        shutil.copy2(sample, out_path)

    out = fetch_youtube_segment(
        "https://youtube.com/watch?v=123",
        start_sec=10.0,
        end_sec=20.0,
        output_path=tmp_path / "dl" / "clip.mp4",
        ytdlp_runner=fake_yt_runner,
    )
    assert out.exists()
