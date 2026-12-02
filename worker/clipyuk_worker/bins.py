from __future__ import annotations

import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any


def resolve_bin(name: str) -> str:
    if name == "yt-dlp":
        venv_candidate = Path(sys.executable).parent / "yt-dlp.exe"
        if venv_candidate.exists():
            return str(venv_candidate)

    found = shutil.which(name)
    if found:
        return found

    local_appdata = os.environ.get("LOCALAPPDATA", "")
    if local_appdata:
        links = Path(local_appdata) / "Microsoft" / "WinGet" / "Links" / f"{name}.exe"
        if links.exists():
            os.environ["PATH"] = f"{links.parent}{os.pathsep}{os.environ.get('PATH', '')}"
            return str(links)
        pkgs = Path(local_appdata) / "Microsoft" / "WinGet" / "Packages"
        if pkgs.exists():
            matches = list(pkgs.glob(f"Gyan.FFmpeg*/**/bin/{name}.exe"))
            if matches:
                os.environ["PATH"] = f"{matches[0].parent}{os.pathsep}{os.environ.get('PATH', '')}"
                return str(matches[0])

    raise RuntimeError(f"Required binary '{name}' not found in PATH or WinGet packages.")


def ensure_ffmpeg_on_path() -> str:
    node_dir = Path("C:/Program Files/nodejs")
    if node_dir.exists() and str(node_dir) not in os.environ.get("PATH", ""):
        os.environ["PATH"] = f"{node_dir}{os.pathsep}{os.environ.get('PATH', '')}"
    return resolve_bin("ffmpeg")


def write_json_atomic(path: Path, payload: Any) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f"{path.suffix}.tmp.{os.getpid()}")
    tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)
    return path
