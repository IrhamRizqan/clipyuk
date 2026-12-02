from __future__ import annotations

import subprocess
from pathlib import Path

from conftest import find_media_bin
from clipyuk_worker.live_buffer import (
    _build_live_ffmpeg_cmd,
    clip_from_buffer,
    prune_ring_buffer,
    start_live_buffer,
)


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
    # Review Focus #4b: user requests 90s when only 2 segments (~4s) exist, with reset_timestamps=1 like live HLS
    ffmpeg = find_media_bin("ffmpeg")
    ffprobe = find_media_bin("ffprobe")
    buf = tmp_path / "live-buffer"
    buf.mkdir()
    raw_60fps = tmp_path / "raw_60fps.mp4"
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc=size=640x360:rate=60",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=48000",
            "-t",
            "4",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            str(raw_60fps),
        ],
        check=True,
        capture_output=True,
    )
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-i",
            str(raw_60fps),
            "-c",
            "copy",
            "-f",
            "segment",
            "-segment_time",
            "2",
            "-reset_timestamps",
            "1",
            str(buf / "seg_%05d.ts"),
        ],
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
    clip_mp4 = tmp_path / "segments" / "live-1" / "clip.mp4"
    assert result["partialBuffer"] is True
    assert result["note"] == "pose kocak"
    assert clip_mp4.exists()
    assert (tmp_path / "segments" / "live-1" / "words.json").exists()
    assert (tmp_path / "segments" / "live-1" / "contact-sheet.jpg").exists()

    rate_out = subprocess.check_output(
        [
            ffprobe,
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=r_frame_rate,avg_frame_rate",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(clip_mp4),
        ],
        text=True,
    ).splitlines()
    assert rate_out[0].strip() == "30/1"
    assert rate_out[1].strip() == "30/1"


def test_start_live_buffer_clears_stale_segments_and_records_startup_error(tmp_path: Path, monkeypatch):
    import json
    import clipyuk_worker.live_buffer as lb

    buf = tmp_path / "live-buffer"
    buf.mkdir()
    stale = buf / "seg_00025.ts"
    stale.write_bytes(b"stale-data")

    def boom_resolver(url: str) -> str:
        raise RuntimeError("Stream is offline")

    monkeypatch.setattr(lb, "_resolve_live_stream_url", boom_resolver)
    start_live_buffer("https://youtube.com/watch?v=dead", tmp_path, max_minutes=10)

    assert not stale.exists()
    state = json.loads((tmp_path / "live-state.json").read_text(encoding="utf-8"))
    assert state["status"] == "stopped"
    assert "Stream is offline" in state.get("error", "")


def test_build_live_ffmpeg_cmd_maps_separate_video_and_audio_hls_urls(tmp_path: Path):
    cmd_dual = _build_live_ffmpeg_cmd(
        "ffmpeg",
        ["https://manifest.googlevideo.com/video.m3u8", "https://manifest.googlevideo.com/audio.m3u8"],
        tmp_path,
    )
    assert cmd_dual.count("-i") == 2
    assert "-map" in cmd_dual
    assert "0:v:0" in cmd_dual
    assert "1:a:0" in cmd_dual

    cmd_single = _build_live_ffmpeg_cmd(
        "ffmpeg",
        ["https://manifest.googlevideo.com/muxed.m3u8"],
        tmp_path,
    )
    assert cmd_single.count("-i") == 1


def test_stop_live_buffer_reconciles_stale_running_state(tmp_path: Path):
    import json
    from clipyuk_worker.live_buffer import stop_live_buffer

    buf = tmp_path / "live-buffer"
    buf.mkdir()
    (buf / "seg_00000.ts").write_bytes(b"1234")
    (tmp_path / "live-state.json").write_text(
        json.dumps(
            {
                "status": "running",
                "sourceUrl": "https://youtube.com/watch?v=live",
                "updatedAt": "2020-01-01T00:00:00+00:00",
                "workerPid": 999999,
                "ffmpegPid": 999998,
                "segmentCount": 1,
                "bufferedSec": 10,
                "diskBytes": 4,
            }
        ),
        encoding="utf-8",
    )

    stop_live_buffer(tmp_path)
    state = json.loads((tmp_path / "live-state.json").read_text(encoding="utf-8"))
    assert state["status"] == "stopped"


def test_windows_job_object_kills_child_when_closed():
    import os
    import sys
    from clipyuk_worker.live_buffer import _bind_child_to_kill_job, _close_win_handle

    if os.name != "nt":
        return

    child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
    try:
        job_handle = _bind_child_to_kill_job(child)
        assert job_handle is not None
        assert child.poll() is None
        _close_win_handle(job_handle)
        child.wait(timeout=3)
        assert child.poll() is not None
    finally:
        if child.poll() is None:
            child.kill()



