from __future__ import annotations

import json
from pathlib import Path

from clipyuk_worker.vod_scan import detect_loudness_peaks, parse_vtt_captions, probe_local_video, scan_vod

SAMPLE_VTT = """WEBVTT
Kind: captions
Language: id

00:00:01.000 --> 00:00:03.500
Halo semuanya main GTA 6

00:00:03.500 --> 00:00:06.200
<c>Wah</c> ini mirip Verrel Bramasta banget
"""


def fake_runner_with_subs(url: str, sub_dir: Path) -> dict:
    (sub_dir / "abc.id.vtt").write_text(SAMPLE_VTT, encoding="utf-8")
    return {
        "id": "abc",
        "title": "LIVE GTA 6 WINDAH BASUDARA",
        "duration": 7200,
        "uploader": "Windah Basudara",
        "webpage_url": url,
        "heatmap": [
            {"start_time": 0.0, "end_time": 60.0, "value": 0.15},
            {"start_time": 1200.0, "end_time": 1260.0, "value": 0.96},
            {"start_time": 3400.0, "end_time": 3460.0, "value": 0.88},
        ],
    }


def fake_runner_no_subs(url: str, sub_dir: Path) -> dict:
    return {
        "id": "nosub",
        "title": "VOD Tanpa Subtitle",
        "duration": 3600,
        "uploader": "Windah Basudara",
        "webpage_url": url,
        "heatmap": [
            {"start_time": 100.0, "end_time": 160.0, "value": 0.72},
            {"start_time": 800.0, "end_time": 860.0, "value": 0.91},
        ],
    }


def test_scan_vod_parses_metadata_heatmap_and_vtt_captions(tmp_path: Path):
    result = scan_vod("https://youtube.com/watch?v=abc", tmp_path, ytdlp_runner=fake_runner_with_subs)
    assert result["transcriptSource"] == "youtube"
    assert result["fallbackRequired"] is False
    assert (tmp_path / "source.json").exists()
    assert len(json.loads((tmp_path / "heatmap.json").read_text(encoding="utf-8"))["points"]) == 3
    segments = json.loads((tmp_path / "scan-transcript.json").read_text(encoding="utf-8"))["segments"]
    assert segments[0]["text"] == "Halo semuanya main GTA 6"
    assert segments[0]["start"] == 1.0
    assert segments[1]["text"] == "Wah ini mirip Verrel Bramasta banget"


def test_scan_vod_gracefully_handles_missing_captions(tmp_path: Path):
    # Review Focus #1: YouTube VOD has no auto-captions
    result = scan_vod("https://youtube.com/watch?v=nosub", tmp_path, ytdlp_runner=fake_runner_no_subs)
    assert result["transcriptSource"] == "none"
    assert result["fallbackRequired"] is True
    assert json.loads((tmp_path / "scan-transcript.json").read_text(encoding="utf-8"))["segments"] == []
    assert len(json.loads((tmp_path / "heatmap.json").read_text(encoding="utf-8"))["points"]) == 2


def test_probe_local_flags_long_videos_and_detects_loudness_peaks(tmp_path: Path, make_test_video):
    vid = make_test_video(tmp_path, "sample.mp4", duration_sec=6.0, loud_spike_at=3.5)
    info = probe_local_video(vid, tmp_path / "proj", long_threshold_sec=5.0)
    assert info["type"] == "local-file"
    assert info["needsTimeRange"] is True
    peaks = detect_loudness_peaks(vid, top_k=3, min_gap_sec=1.5)
    assert len(peaks) >= 1
    assert any(2.5 <= p["timeSec"] <= 4.5 for p in peaks)


def test_parse_vtt_supports_short_mm_ss_timestamps():
    short_vtt = "WEBVTT\n\n01:05.000 --> 01:08.500\nMomen tanpa jam di depan\n"
    segs = parse_vtt_captions(short_vtt)
    assert len(segs) == 1
    assert segs[0] == {"start": 65.0, "end": 68.5, "text": "Momen tanpa jam di depan"}

