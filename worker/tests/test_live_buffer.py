from __future__ import annotations

import subprocess
from pathlib import Path

from conftest import find_media_bin
from clipyuk_worker.live_buffer import clip_from_buffer, prune_ring_buffer


def fake_whisper_transcriber(video_path: Path, model_size: str) -> dict:
    return {
        "language": "id",
        "durationSec": 4.0,
        "words": [{"text": "Wkwk", "start": 0.2, "end": 0.8}],
    }


def test_prune_ring_buffer_enforces_cap(tmp_path: Path):
    # Review Focus #4a: 10-min / 60-segment cap enforced
    buf = tmp_path / "live-buffer"
    buf.mkdir()
    for i in range(65):
        (buf / f"seg_{i:05d}.ts").write_bytes(b"x")
    removed = prune_ring_buffer(buf, max_segments=60)
    assert len(removed) == 5
    remaining = sorted(p.name for p in buf.glob("seg_*.ts"))
    assert len(remaining) == 60
    assert remaining[0] == "seg_00005.ts"


def test_clip_from_buffer_gracefully_clips_partial_buffer(tmp_path: Path, make_test_video):
    # Review Focus #4b: user requests 90s when only 2 segments (~4s) exist
    ffmpeg = find_media_bin("ffmpeg")
    buf = tmp_path / "live-buffer"
    buf.mkdir()
    for i in range(2):
        mp4 = make_test_video(tmp_path, f"raw_{i}.mp4", duration_sec=2.0)
        subprocess.run(
            [ffmpeg, "-y", "-i", str(mp4), "-c", "copy", "-bsf:v", "h264_mp4toannexb", str(buf / f"seg_{i:05d}.ts")],
            check=True,
            capture_output=True,
        )
    result = clip_from_buffer(
        tmp_path,
        seconds=90,
        clip_id="live-1",
        note="pose kocak",
        transcriber=fake_whisper_transcriber,
    )
    assert result["partialBuffer"] is True
    assert result["note"] == "pose kocak"
    assert (tmp_path / "segments" / "live-1" / "clip.mp4").exists()
    assert (tmp_path / "segments" / "live-1" / "words.json").exists()
    assert (tmp_path / "segments" / "live-1" / "contact-sheet.jpg").exists()
