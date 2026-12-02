from __future__ import annotations

import json
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Callable

from .bins import ensure_ffmpeg_on_path, resolve_bin, write_json_atomic

VTT_TIMING_RE = re.compile(
    r"(?:(?P<sh>\d{1,2}):)?(?P<sm>\d{2}):(?P<ss>\d{2}\.\d{3})\s*-->\s*(?:(?P<eh>\d{1,2}):)?(?P<em>\d{2}):(?P<es>\d{2}\.\d{3})"
)
VTT_TAG_RE = re.compile(r"<[^>]+>")


def _to_sec(h: str | None, m: str, s: str) -> float:
    return round(int(h or 0) * 3600 + int(m) * 60 + float(s), 3)


def parse_vtt_captions(vtt_text: str) -> list[dict]:
    segments: list[dict] = []
    blocks = re.split(r"\r?\n\r?\n", vtt_text.strip())
    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue
        timing_idx = next((i for i, ln in enumerate(lines) if VTT_TIMING_RE.search(ln)), None)
        if timing_idx is None:
            continue
        match = VTT_TIMING_RE.search(lines[timing_idx])
        if not match:
            continue
        start = _to_sec(match.group("sh"), match.group("sm"), match.group("ss"))
        end = _to_sec(match.group("eh"), match.group("em"), match.group("es"))
        raw_text = " ".join(lines[timing_idx + 1 :])
        clean = re.sub(r"\s+", " ", VTT_TAG_RE.sub("", raw_text)).strip()
        if not clean:
            continue
        if segments and segments[-1]["text"] == clean and abs(segments[-1]["end"] - start) < 0.25:
            segments[-1]["end"] = end
            continue
        segments.append({"start": start, "end": end, "text": clean})
    return segments


def _default_ytdlp_runner(url: str, sub_dir: Path) -> dict:
    ensure_ffmpeg_on_path()
    ytdlp = resolve_bin("yt-dlp")
    out_tpl = str(sub_dir / "%(id)s.%(ext)s")
    cmd_with_subs = [
        ytdlp,
        "--js-runtimes",
        "node",
        "--no-playlist",
        "--skip-download",
        "--write-sub",
        "--write-auto-sub",
        "--sub-langs",
        "id.*,id,en.*,en",
        "--sub-format",
        "vtt",
        "-o",
        out_tpl,
        "--dump-single-json",
        url,
    ]
    proc = subprocess.run(cmd_with_subs, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        # Fallback: subtitle download failed (e.g. HTTP 429 on timedtext); fetch metadata + heatmap only
        proc = subprocess.run(
            [ytdlp, "--js-runtimes", "node", "--no-playlist", "--skip-download", "--dump-single-json", url],
            capture_output=True,
            text=True,
            check=True,
        )

    lines = [ln for ln in proc.stdout.splitlines() if ln.strip().startswith("{")]
    if not lines:
        raise RuntimeError("yt-dlp returned no JSON metadata")
    return json.loads(lines[-1])


def scan_vod(
    url: str,
    project_dir: Path,
    ytdlp_runner: Callable[[str, Path], dict] | None = None,
) -> dict:
    project_dir = Path(project_dir)
    project_dir.mkdir(parents=True, exist_ok=True)
    runner = ytdlp_runner or _default_ytdlp_runner

    with tempfile.TemporaryDirectory(prefix="clipyuk_subs_") as tmp_sub:
        sub_path = Path(tmp_sub)
        info = runner(url, sub_path)
        vtt_files = sorted(
            sub_path.glob("*.vtt"),
            key=lambda p: (0 if ".id" in p.name else 1, p.name),
        )
        segments: list[dict] = []
        if vtt_files:
            segments = parse_vtt_captions(vtt_files[0].read_text(encoding="utf-8", errors="replace"))

    has_subs = len(segments) > 0
    transcript_source = "youtube" if has_subs else "none"
    fallback_required = not has_subs

    raw_heatmap = info.get("heatmap") or []
    heatmap_points = [
        {
            "startSec": float(pt.get("start_time", 0.0)),
            "endSec": float(pt.get("end_time", 0.0)),
            "score": round(float(pt.get("value", 0.0)), 4),
        }
        for pt in raw_heatmap
    ]

    source_payload = {
        "type": "youtube-vod",
        "sourceUrl": info.get("webpage_url") or url,
        "videoId": info.get("id") or "",
        "title": info.get("title") or "Untitled YouTube VOD",
        "uploader": info.get("uploader") or "",
        "durationSec": float(info.get("duration") or 0.0),
        "thumbnailUrl": info.get("thumbnail") or "",
        "transcriptSource": transcript_source,
        "fallbackRequired": fallback_required,
    }
    write_json_atomic(project_dir / "source.json", source_payload)
    write_json_atomic(project_dir / "heatmap.json", {"points": heatmap_points})
    write_json_atomic(
        project_dir / "scan-transcript.json",
        {
            "source": transcript_source,
            "fallbackRequired": fallback_required,
            "segments": segments,
        },
    )
    return source_payload


def probe_local_video(
    video_path: Path,
    project_dir: Path,
    long_threshold_sec: float = 1200.0,
) -> dict:
    video_path = Path(video_path).resolve()
    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")
    ffprobe = resolve_bin("ffprobe")
    proc = subprocess.run(
        [ffprobe, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(video_path)],
        capture_output=True,
        text=True,
        check=True,
    )
    probe = json.loads(proc.stdout)
    duration = float(probe.get("format", {}).get("duration") or 0.0)
    vstream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), {})
    payload = {
        "type": "local-file",
        "localPath": str(video_path),
        "title": video_path.stem,
        "durationSec": round(duration, 3),
        "width": int(vstream.get("width") or 0),
        "height": int(vstream.get("height") or 0),
        "needsTimeRange": duration > long_threshold_sec,
    }
    write_json_atomic(Path(project_dir) / "source.json", payload)
    return payload


def detect_loudness_peaks(
    video_path: Path,
    top_k: int = 12,
    min_gap_sec: float = 20.0,
) -> list[dict]:
    ffmpeg = resolve_bin("ffmpeg")
    window_samples = 24000
    cmd = [
        ffmpeg,
        "-hide_banner",
        "-nostats",
        "-i",
        str(video_path),
        "-vn",
        "-af",
        f"aresample=48000,asetnsamples=n={window_samples},astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.Peak_level",
        "-f",
        "null",
        "-",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    output = proc.stderr + "\n" + proc.stdout

    pts_re = re.compile(r"pts_time:([0-9.]+)")
    peak_re = re.compile(r"lavfi\.astats\.Overall\.Peak_level=(-?[0-9.]+)")

    raw_frames: list[tuple[float, float]] = []
    current_t: float | None = None
    for line in output.splitlines():
        m_t = pts_re.search(line)
        if m_t:
            current_t = float(m_t.group(1))
            continue
        m_p = peak_re.search(line)
        if m_p and current_t is not None:
            val = float(m_p.group(1))
            if val > -90.0:
                raw_frames.append((current_t, val))

    if not raw_frames:
        return []

    ranked = sorted(raw_frames, key=lambda item: item[1], reverse=True)
    selected: list[dict] = []
    for t_sec, db in ranked:
        if any(abs(t_sec - s["timeSec"]) < min_gap_sec for s in selected):
            continue
        selected.append({"timeSec": round(t_sec, 2), "peakDb": round(db, 2)})
        if len(selected) >= top_k:
            break

    return sorted(selected, key=lambda s: s["timeSec"])
