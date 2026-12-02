from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Callable

import pytest


def find_media_bin(name: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    local_appdata = os.environ.get("LOCALAPPDATA", "")
    if local_appdata:
        links = Path(local_appdata) / "Microsoft" / "WinGet" / "Links" / f"{name}.exe"
        if links.exists():
            return str(links)
        pkgs = Path(local_appdata) / "Microsoft" / "WinGet" / "Packages"
        if pkgs.exists():
            matches = list(pkgs.glob(f"Gyan.FFmpeg*/**/bin/{name}.exe"))
            if matches:
                return str(matches[0])
    raise RuntimeError(f"Could not find {name} binary")


def ffprobe_json(video_path: Path) -> dict:
    ffprobe = find_media_bin("ffprobe")
    proc = subprocess.run(
        [ffprobe, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(video_path)],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(proc.stdout)


@pytest.fixture
def make_test_video() -> Callable[..., Path]:
    ffmpeg = find_media_bin("ffmpeg")

    def _builder(
        tmp_path: Path,
        name: str,
        duration_sec: float,
        width: int = 640,
        height: int = 360,
        fps: int = 30,
        with_audio: bool = True,
        audio_channels: int = 2,
        loud_spike_at: float | None = None,
    ) -> Path:
        out = tmp_path / name
        out.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            ffmpeg,
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"testsrc2=size={width}x{height}:rate={fps}:duration={duration_sec}",
        ]
        if with_audio:
            if loud_spike_at is not None:
                lo = max(0.0, loud_spike_at - 0.35)
                hi = min(duration_sec, loud_spike_at + 0.35)
                vol_expr = f"if(between(t,{lo},{hi}),0.95,0.03)"
            else:
                vol_expr = "0.2"
            cmd.extend(
                [
                    "-f",
                    "lavfi",
                    "-i",
                    f"sine=frequency=440:sample_rate=48000:duration={duration_sec}",
                    "-af",
                    f"volume='{vol_expr}':eval=frame,aformat=channel_layouts={'stereo' if audio_channels == 2 else 'mono'}",
                    "-c:a",
                    "aac",
                    "-ar",
                    "48000",
                ]
            )
        cmd.extend(["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", str(out)])
        subprocess.run(cmd, check=True, capture_output=True)
        return out

    return _builder
