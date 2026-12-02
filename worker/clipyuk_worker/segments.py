from __future__ import annotations

import json
import math
import subprocess
import tempfile
from pathlib import Path
from typing import Callable

from PIL import Image, ImageDraw

from .bins import ensure_ffmpeg_on_path, resolve_bin, write_json_atomic

_WHISPER_CACHE: dict[str, object] = {}


def slice_local_segment(source_path: Path, start_sec: float, end_sec: float, output_path: Path) -> Path:
    source_path = Path(source_path).resolve()
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    duration = max(0.2, float(end_sec) - float(start_sec))
    ffmpeg = resolve_bin("ffmpeg")
    cmd = [
        ffmpeg,
        "-y",
        "-ss",
        f"{max(0.0, float(start_sec)):.3f}",
        "-i",
        str(source_path),
        "-t",
        f"{duration:.3f}",
        "-r",
        "30",
        "-fps_mode",
        "cfr",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-g",
        "30",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        str(output_path),
    ]
    subprocess.run(cmd, check=True, capture_output=True)
    return output_path


def _default_ytdlp_segment_runner(url: str, start_sec: float, end_sec: float, output_path: Path) -> None:
    ffmpeg_path = ensure_ffmpeg_on_path()
    ytdlp = resolve_bin("yt-dlp")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    raw_tmp = output_path.with_suffix(".raw.mp4")
    cmd = [
        ytdlp,
        "--js-runtimes",
        "node",
        "--no-playlist",
        "--ffmpeg-location",
        str(Path(ffmpeg_path).parent),
        "-f",
        "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/b",
        "--merge-output-format",
        "mp4",
        "--download-sections",
        f"*{max(0.0, start_sec):.2f}-{end_sec:.2f}",
        "-o",
        str(raw_tmp),
        url,
    ]
    try:
        subprocess.run(cmd, check=True, capture_output=True)
        subprocess.run(
            [
                ffmpeg_path,
                "-y",
                "-i",
                str(raw_tmp),
                "-r",
                "30",
                "-fps_mode",
                "cfr",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "20",
                "-g",
                "30",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-ar",
                "48000",
                "-ac",
                "2",
                "-movflags",
                "+faststart",
                str(output_path),
            ],
            check=True,
            capture_output=True,
        )
    finally:
        raw_tmp.unlink(missing_ok=True)


def fetch_youtube_segment(
    url: str,
    start_sec: float,
    end_sec: float,
    output_path: Path,
    ytdlp_runner: Callable[[str, float, float, Path], None] | None = None,
) -> Path:
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    runner = ytdlp_runner or _default_ytdlp_segment_runner
    runner(url, float(start_sec), float(end_sec), output_path)
    if not output_path.exists():
        raise RuntimeError(f"Segment download produced no file at {output_path}")
    return output_path


def _default_whisper_transcriber(video_path: Path, model_size: str) -> dict:
    from faster_whisper import WhisperModel

    ensure_ffmpeg_on_path()
    if model_size not in _WHISPER_CACHE:
        _WHISPER_CACHE[model_size] = WhisperModel(model_size, device="cpu", compute_type="int8")
    model = _WHISPER_CACHE[model_size]
    segments, info = model.transcribe(
        str(video_path),
        task="transcribe",
        word_timestamps=True,
        vad_filter=True,
        condition_on_previous_text=False,
    )
    words: list[dict] = []
    for seg in segments:
        if seg.words:
            for w in seg.words:
                token = (w.word or "").strip()
                if token:
                    words.append(
                        {
                            "text": token,
                            "start": round(float(w.start), 3),
                            "end": round(float(w.end), 3),
                        }
                    )
        else:
            token = (seg.text or "").strip()
            if token:
                words.append(
                    {
                        "text": token,
                        "start": round(float(seg.start), 3),
                        "end": round(float(seg.end), 3),
                    }
                )
    return {
        "language": getattr(info, "language", "id") or "id",
        "durationSec": round(float(getattr(info, "duration", 0.0)), 3),
        "words": words,
    }


def transcribe_segment(
    video_path: Path,
    output_json: Path,
    model_size: str = "small",
    transcriber: Callable[[Path, str], dict] | None = None,
) -> dict:
    video_path = Path(video_path)
    output_json = Path(output_json)
    fn = transcriber or _default_whisper_transcriber
    payload = fn(video_path, model_size)
    write_json_atomic(output_json, payload)
    return payload


def _fmt_mmss(sec: float) -> str:
    m = int(sec // 60)
    s = sec - m * 60
    return f"{m:02d}:{s:04.1f}"


def build_contact_sheet(
    video_path: Path,
    output_jpg: Path,
    interval_sec: float = 2.0,
    columns: int = 4,
    tile_width: int = 360,
) -> Path:
    video_path = Path(video_path)
    output_jpg = Path(output_jpg)
    output_jpg.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = resolve_bin("ffmpeg")

    with tempfile.TemporaryDirectory(prefix="clipyuk_frames_") as tmp_dir:
        tmp_path = Path(tmp_dir)
        fps_expr = f"1/{max(0.25, float(interval_sec))}"
        cmd = [
            ffmpeg,
            "-y",
            "-i",
            str(video_path),
            "-vf",
            f"fps={fps_expr},scale={tile_width}:-1",
            str(tmp_path / "frame_%04d.jpg"),
        ]
        subprocess.run(cmd, check=True, capture_output=True)
        frames = sorted(tmp_path.glob("frame_*.jpg"))
        if not frames:
            # Fallback: grab first frame
            subprocess.run(
                [ffmpeg, "-y", "-i", str(video_path), "-frames:v", "1", "-vf", f"scale={tile_width}:-1", str(tmp_path / "frame_0001.jpg")],
                check=True,
                capture_output=True,
            )
            frames = sorted(tmp_path.glob("frame_*.jpg"))

        tiles: list[Image.Image] = []
        for idx, frame_file in enumerate(frames):
            with Image.open(frame_file) as im:
                tile = im.convert("RGB")
            draw = ImageDraw.Draw(tile)
            stamp = _fmt_mmss(idx * interval_sec)
            draw.rectangle((6, 6, 78, 26), fill=(11, 13, 17))
            draw.text((12, 10), stamp, fill=(200, 245, 66))
            tiles.append(tile)

    cols = max(1, min(columns, len(tiles)))
    rows = math.ceil(len(tiles) / cols)
    tw, th = tiles[0].size
    sheet = Image.new("RGB", (cols * tw, rows * th), color=(11, 13, 17))
    for i, tile in enumerate(tiles):
        r = i // cols
        c = i % cols
        sheet.paste(tile, (c * tw, r * th))
    sheet.save(output_jpg, format="JPEG", quality=86)
    return output_jpg


def fetch_all_candidates(
    project_dir: Path,
    padding_sec: float = 5.0,
    model_size: str = "small",
    ytdlp_runner: Callable[[str, float, float, Path], None] | None = None,
    transcriber: Callable[[Path, str], dict] | None = None,
) -> list[dict]:
    project_dir = Path(project_dir)
    source = json.loads((project_dir / "source.json").read_text(encoding="utf-8"))
    candidates_doc = json.loads((project_dir / "candidates.json").read_text(encoding="utf-8"))
    candidates = candidates_doc.get("candidates", [])
    max_dur = float(source.get("durationSec") or 0.0)

    manifests: list[dict] = []
    for idx, cand in enumerate(candidates):
        cand_id = str(cand.get("id") or f"seg-{idx + 1}")
        raw_start = float(cand["startSec"])
        raw_end = float(cand["endSec"])
        dl_start = max(0.0, raw_start - padding_sec)
        dl_end = min(max_dur, raw_end + padding_sec) if max_dur > 0 else raw_end + padding_sec

        seg_dir = project_dir / "segments" / cand_id
        seg_dir.mkdir(parents=True, exist_ok=True)
        clip_mp4 = seg_dir / "clip.mp4"

        if source.get("type") == "local-file":
            slice_local_segment(Path(source["localPath"]), dl_start, dl_end, clip_mp4)
        else:
            fetch_youtube_segment(source["sourceUrl"], dl_start, dl_end, clip_mp4, ytdlp_runner=ytdlp_runner)

        words_payload = transcribe_segment(clip_mp4, seg_dir / "words.json", model_size=model_size, transcriber=transcriber)
        sheet_jpg = build_contact_sheet(clip_mp4, seg_dir / "contact-sheet.jpg", interval_sec=2.0, columns=4)
        manifest = {
            "id": cand_id,
            "sourceStartSec": round(dl_start, 3),
            "sourceEndSec": round(dl_end, 3),
            "clipPath": str(clip_mp4),
            "wordsPath": str(seg_dir / "words.json"),
            "contactSheetPath": str(sheet_jpg),
            "wordCount": len(words_payload.get("words", [])),
        }
        write_json_atomic(seg_dir / "manifest.json", manifest)
        manifests.append(manifest)

    return manifests
