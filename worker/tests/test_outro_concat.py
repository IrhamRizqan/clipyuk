from __future__ import annotations

import subprocess
from pathlib import Path

from conftest import ffprobe_json, find_media_bin
from clipyuk_worker.outro_concat import concat_clean_outro


def test_concat_clean_outro_conforms_mismatched_resolution_fps_and_missing_audio(tmp_path: Path, make_test_video):
    main = make_test_video(
        tmp_path, "main.mp4", duration_sec=2.0, width=1080, height=1920, fps=30, with_audio=True, audio_channels=2
    )
    outro = make_test_video(
        tmp_path, "outro.mp4", duration_sec=3.0, width=720, height=1280, fps=24, with_audio=False
    )
    out = tmp_path / "final.mp4"
    concat_clean_outro(main, outro, out)
    info = ffprobe_json(out)
    video_stream = next(s for s in info["streams"] if s["codec_type"] == "video")
    audio_stream = next(s for s in info["streams"] if s["codec_type"] == "audio")
    assert video_stream["width"] == 1080 and video_stream["height"] == 1920
    assert audio_stream["channels"] == 2
    assert 4.7 <= float(info["format"]["duration"]) <= 5.4


def test_concat_clean_outro_preserves_stereo_sync_with_mono_outro(tmp_path: Path, make_test_video):
    main = make_test_video(
        tmp_path, "main2.mp4", duration_sec=2.0, width=1080, height=1920, fps=30, with_audio=True, audio_channels=2
    )
    outro = make_test_video(
        tmp_path, "outro_mono.mp4", duration_sec=3.0, width=1080, height=1920, fps=30, with_audio=True, audio_channels=1
    )
    out = tmp_path / "final_mono.mp4"
    concat_clean_outro(main, outro, out)
    info = ffprobe_json(out)
    audio_stream = next(s for s in info["streams"] if s["codec_type"] == "audio")
    assert audio_stream["channels"] == 2
    assert 4.7 <= float(info["format"]["duration"]) <= 5.4


def test_concat_clean_outro_handles_silent_main_and_anamorphic_sar_outro(tmp_path: Path, make_test_video):
    ffmpeg = find_media_bin("ffmpeg")
    silent_main = make_test_video(
        tmp_path, "silent_main.mp4", duration_sec=2.0, width=1080, height=1920, fps=30, with_audio=False
    )
    raw_outro = make_test_video(
        tmp_path, "raw_outro.mp4", duration_sec=3.0, width=720, height=1280, fps=30, with_audio=True
    )
    anamorphic_outro = tmp_path / "anamorphic_outro.mp4"
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-i",
            str(raw_outro),
            "-vf",
            "setsar=4/3",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-c:a",
            "copy",
            str(anamorphic_outro),
        ],
        check=True,
        capture_output=True,
    )
    out = tmp_path / "final_silent_main.mp4"
    concat_clean_outro(silent_main, anamorphic_outro, out)
    info = ffprobe_json(out)
    video_stream = next(s for s in info["streams"] if s["codec_type"] == "video")
    audio_stream = next(s for s in info["streams"] if s["codec_type"] == "audio")
    assert video_stream["width"] == 1080 and video_stream["height"] == 1920
    assert video_stream.get("sample_aspect_ratio") in ("1:1", None)
    assert audio_stream["channels"] == 2
    assert 4.7 <= float(info["format"]["duration"]) <= 5.4
