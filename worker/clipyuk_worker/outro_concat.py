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
    """Append the mandatory campaign outro cleanly with ZERO filters, overlays, or trimming."""
    main_video = Path(main_video).resolve()
    outro_video = Path(outro_video).resolve()
    output_video = Path(output_video)
    output_video.parent.mkdir(parents=True, exist_ok=True)

    ffmpeg = resolve_bin("ffmpeg")
    main_info = _probe_streams(main_video)
    outro_info = _probe_streams(outro_video)

    main_has_audio = any(s.get("codec_type") == "audio" for s in main_info.get("streams", []))
    outro_has_audio = any(s.get("codec_type") == "audio" for s in outro_info.get("streams", []))
    main_dur = max(0.2, float(main_info.get("format", {}).get("duration") or 1.0))
    outro_dur = max(0.2, float(outro_info.get("format", {}).get("duration") or 3.0))

    # Pre-normalize anamorphic SAR to square pixels BEFORE aspect-ratio-preserving 1080x1920 scale+pad
    v_conform = (
        "scale=trunc(iw*sar/2)*2:trunc(ih/2)*2,setsar=1,"
        "scale=1080:1920:force_original_aspect_ratio=decrease,"
        "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,"
        "setsar=1,fps=30,format=yuv420p,setpts=PTS-STARTPTS"
    )

    cmd = [ffmpeg, "-y", "-i", str(main_video), "-i", str(outro_video)]
    next_input_idx = 2
    main_audio_ref = "0:a"
    outro_audio_ref = "1:a"

    if not main_has_audio:
        cmd.extend(["-f", "lavfi", "-t", f"{main_dur:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"])
        main_audio_ref = f"{next_input_idx}:a"
        next_input_idx += 1

    if not outro_has_audio:
        cmd.extend(["-f", "lavfi", "-t", f"{outro_dur:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"])
        outro_audio_ref = f"{next_input_idx}:a"

    a0_conform = (
        f"aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
        f"asetpts=PTS-STARTPTS,apad,atrim=0:{main_dur:.3f},asetpts=PTS-STARTPTS"
    )
    a1_conform = (
        f"aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
        f"asetpts=PTS-STARTPTS,apad,atrim=0:{outro_dur:.3f},asetpts=PTS-STARTPTS"
    )

    filter_complex = (
        f"[0:v]{v_conform}[v0];"
        f"[{main_audio_ref}]{a0_conform}[a0];"
        f"[1:v]{v_conform}[v1];"
        f"[{outro_audio_ref}]{a1_conform}[a1];"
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
