from __future__ import annotations

import json
import math
import subprocess
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from .bins import ensure_ffmpeg_on_path, resolve_bin, write_json_atomic
from .segments import build_contact_sheet, transcribe_segment

SEGMENT_DURATION_SEC = 10


def prune_ring_buffer(buffer_dir: Path, max_segments: int = 60) -> list[Path]:
    buffer_dir = Path(buffer_dir)
    if not buffer_dir.exists():
        return []
    segs = sorted(buffer_dir.glob("seg_*.ts"))
    if len(segs) <= max_segments:
        return []
    to_remove = segs[: len(segs) - max_segments]
    removed: list[Path] = []
    for p in to_remove:
        try:
            p.unlink()
            removed.append(p)
        except OSError:
            pass
    return removed


def _resolve_live_stream_url(url: str) -> str:
    ytdlp = resolve_bin("yt-dlp")
    proc = subprocess.run(
        [ytdlp, "--no-playlist", "-f", "b[height<=1080]/b", "-g", url],
        capture_output=True,
        text=True,
        check=True,
    )
    lines = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
    if not lines:
        raise RuntimeError("yt-dlp could not resolve live HLS stream URL")
    return lines[0]


def start_live_buffer(url: str, project_dir: Path, max_minutes: int = 10) -> None:
    project_dir = Path(project_dir)
    buffer_dir = project_dir / "live-buffer"
    buffer_dir.mkdir(parents=True, exist_ok=True)
    stop_flag = project_dir / "live-stop.flag"
    if stop_flag.exists():
        stop_flag.unlink()

    # Clear stale segments from previous runs so seg_00000.ts starts fresh
    for old_seg in buffer_dir.glob("seg_*.ts"):
        old_seg.unlink(missing_ok=True)

    started_at = datetime.now(timezone.utc).isoformat()
    proc: subprocess.Popen | None = None
    log_handle = None
    error_msg: str | None = None

    try:
        ffmpeg = ensure_ffmpeg_on_path()
        stream_url = _resolve_live_stream_url(url)
        max_segments = max(6, int(math.ceil((max_minutes * 60) / SEGMENT_DURATION_SEC)))

        log_handle = (project_dir / "live-ffmpeg.log").open("ab")
        cmd = [
            ffmpeg,
            "-hide_banner",
            "-loglevel",
            "warning",
            "-y",
            "-i",
            stream_url,
            "-c",
            "copy",
            "-f",
            "segment",
            "-segment_time",
            str(SEGMENT_DURATION_SEC),
            "-reset_timestamps",
            "1",
            str(buffer_dir / "seg_%05d.ts"),
        ]
        proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=log_handle)

        while proc.poll() is None:
            if stop_flag.exists():
                proc.terminate()
                break
            prune_ring_buffer(buffer_dir, max_segments=max_segments)
            segs = sorted(buffer_dir.glob("seg_*.ts"))
            completed_count = max(0, len(segs) - 1) if len(segs) > 1 else len(segs)
            disk_bytes = sum(s.stat().st_size for s in segs if s.exists())
            write_json_atomic(
                project_dir / "live-state.json",
                {
                    "status": "running",
                    "sourceUrl": url,
                    "startedAt": started_at,
                    "updatedAt": datetime.now(timezone.utc).isoformat(),
                    "segmentCount": completed_count,
                    "bufferedSec": completed_count * SEGMENT_DURATION_SEC,
                    "diskBytes": disk_bytes,
                },
            )
            time.sleep(2.0)

        if proc.returncode not in (0, None) and not stop_flag.exists():
            error_msg = f"FFmpeg live stream exited with code {proc.returncode}"
    except Exception as exc:
        error_msg = str(exc)
    finally:
        if proc is not None and proc.poll() is None:
            proc.kill()
        if log_handle is not None:
            log_handle.close()
        segs = sorted(buffer_dir.glob("seg_*.ts"))
        disk_bytes = sum(s.stat().st_size for s in segs if s.exists())
        final_state: dict = {
            "status": "stopped",
            "sourceUrl": url,
            "startedAt": started_at,
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "segmentCount": len(segs),
            "bufferedSec": len(segs) * SEGMENT_DURATION_SEC,
            "diskBytes": disk_bytes,
        }
        if error_msg:
            final_state["error"] = error_msg
        write_json_atomic(project_dir / "live-state.json", final_state)


def stop_live_buffer(project_dir: Path) -> dict:
    project_dir = Path(project_dir)
    project_dir.mkdir(parents=True, exist_ok=True)
    flag = project_dir / "live-stop.flag"
    flag.write_text("stop", encoding="utf-8")
    return {"signaled": True}


def clip_from_buffer(
    project_dir: Path,
    seconds: int,
    clip_id: str,
    note: str = "",
    model_size: str = "small",
    transcriber: Callable[[Path, str], dict] | None = None,
) -> dict:
    project_dir = Path(project_dir)
    buffer_dir = project_dir / "live-buffer"
    segs = sorted(buffer_dir.glob("seg_*.ts"))
    if not segs:
        raise RuntimeError("No live buffer segments available yet.")

    state_file = project_dir / "live-state.json"
    is_running = False
    if state_file.exists():
        try:
            is_running = json.loads(state_file.read_text(encoding="utf-8")).get("status") == "running"
        except json.JSONDecodeError:
            is_running = False

    usable = segs[:-1] if (is_running and len(segs) > 1) else segs
    needed = max(1, int(math.ceil(float(seconds) / SEGMENT_DURATION_SEC)))
    partial_buffer = len(usable) < needed
    chosen = usable[-needed:]

    seg_out_dir = project_dir / "segments" / clip_id
    seg_out_dir.mkdir(parents=True, exist_ok=True)
    clip_mp4 = seg_out_dir / "clip.mp4"

    ffmpeg = resolve_bin("ffmpeg")
    with tempfile.NamedTemporaryFile(mode="w", suffix=".txt", delete=False, encoding="utf-8") as tf:
        for p in chosen:
            escaped = str(p.resolve()).replace("'", "'\\''")
            tf.write(f"file '{escaped}'\n")
        concat_list = Path(tf.name)

    try:
        subprocess.run(
            [
                ffmpeg,
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(concat_list),
                "-c",
                "copy",
                "-bsf:a",
                "aac_adtstoasc",
                str(clip_mp4),
            ],
            check=True,
            capture_output=True,
        )
    except subprocess.CalledProcessError:
        subprocess.run(
            [ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-c", "copy", str(clip_mp4)],
            check=True,
            capture_output=True,
        )
    finally:
        concat_list.unlink(missing_ok=True)

    words_payload = transcribe_segment(clip_mp4, seg_out_dir / "words.json", model_size=model_size, transcriber=transcriber)
    sheet_jpg = build_contact_sheet(clip_mp4, seg_out_dir / "contact-sheet.jpg", interval_sec=2.0, columns=4)
    manifest = {
        "id": clip_id,
        "requestedSec": seconds,
        "partialBuffer": partial_buffer,
        "segmentCount": len(chosen),
        "note": note,
        "clipPath": str(clip_mp4),
        "wordsPath": str(seg_out_dir / "words.json"),
        "contactSheetPath": str(sheet_jpg),
        "wordCount": len(words_payload.get("words", [])),
    }
    write_json_atomic(seg_out_dir / "manifest.json", manifest)
    return manifest
