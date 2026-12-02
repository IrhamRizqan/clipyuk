from __future__ import annotations

import json
import subprocess
from pathlib import Path

from .bins import resolve_bin


def _probe_streams(video_path: Path) -> dict:
    ffprobe = resolve_bin("ffprobe")
    proc = subprocess.run(
        [ffprobe, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(video_path)],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(proc.stdout)


def concat_clean_outro(main_video: Path, outro_video: Path, output_video: Path) -> Path:
    """Append the mandatory campaign outro cleanly with ZERO filters, overlays, or trimming.

    Only technical stream parameters (1080x1920, 30fps, SAR 1:1, yuv420p, 48kHz stereo AAC)
    are conformed so FFmpeg concatenation succeeds cleanly across arbitrary outro files.
    """
    main_video = Path(main_video).resolve()
    outro_video = Path(outro_video).resolve()
    output_video = Path(output_video)
    output_video.parent.mkdir(parents=True, exist_ok=True)

    ffmpeg = resolve_bin("ffmpeg")
    outro_info = _probe_streams(outro_video)
    outro_has_audio = any(s.get("codec_type") == "audio" for s in outro_info.get("streams", []))
    outro_duration = float(outro_info.get("format", {}).get("duration") or 3.0)

    v_conform = (
        "scale=1080:1920:force_original_aspect_ratio=decrease,"
        "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,"
        "setsar=1,fps=30,format=yuv420p"
    )
    a_conform = "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo"

    cmd = [ffmpeg, "-y", "-i", str(main_video), "-i", str(outro_video)]
    if outro_has_audio:
        filter_complex = (
            f"[0:v]{v_conform}[v0];"
            f"[0:a]{a_conform}[a0];"
            f"[1:v]{v_conform}[v1];"
            f"[1:a]{a_conform}[a1];"
            f"[v0][a0][v1][a1]concat=n=2:v=1:a=1[outv][outa]"
        )
    else:
        cmd.extend(["-f", "lavfi", "-t", f"{outro_duration:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"])
        filter_complex = (
            f"[0:v]{v_conform}[v0];"
            f"[0:a]{a_conform}[a0];"
            f"[1:v]{v_conform}[v1];"
            f"[2:a]{a_conform}[a1];"
            f"[v0][a0][v1][a1]concat=n=2:v=1:a=1[outv][outa]"
        )

    cmd.extend(
        [
            "-filter_complex",
            filter_complex,
            "-map",
            "[outv]",
            "-map",
            "[outa]",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "19",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(output_video),
        ]
    )
    subprocess.run(cmd, check=True, capture_output=True)
    return output_video
