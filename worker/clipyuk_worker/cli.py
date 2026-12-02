from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .bins import write_json_atomic
from .segments import (
    build_contact_sheet,
    fetch_all_candidates,
    slice_local_segment,
    transcribe_segment,
)
from .vod_scan import detect_loudness_peaks, probe_local_video, scan_vod


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="clipyuk_worker")
    sub = parser.add_subparsers(dest="command", required=True)

    p_scan = sub.add_parser("scan-vod")
    p_scan.add_argument("--url", required=True)
    p_scan.add_argument("--project-dir", required=True)

    p_probe = sub.add_parser("probe-local")
    p_probe.add_argument("--video", required=True)
    p_probe.add_argument("--project-dir", required=True)

    p_peaks = sub.add_parser("loudness-peaks")
    p_peaks.add_argument("--video", required=True)
    p_peaks.add_argument("--output", required=True)
    p_peaks.add_argument("--top-k", type=int, default=12)
    p_peaks.add_argument("--min-gap", type=float, default=20.0)

    p_fetch = sub.add_parser("fetch-segments")
    p_fetch.add_argument("--project-dir", required=True)
    p_fetch.add_argument("--padding", type=float, default=5.0)
    p_fetch.add_argument("--model", default="small")

    p_slice = sub.add_parser("slice-local")
    p_slice.add_argument("--video", required=True)
    p_slice.add_argument("--start", type=float, required=True)
    p_slice.add_argument("--end", type=float, required=True)
    p_slice.add_argument("--output", required=True)

    p_trans = sub.add_parser("transcribe")
    p_trans.add_argument("--video", required=True)
    p_trans.add_argument("--output", required=True)
    p_trans.add_argument("--model", default="small")

    p_sheet = sub.add_parser("contact-sheet")
    p_sheet.add_argument("--video", required=True)
    p_sheet.add_argument("--output", required=True)
    p_sheet.add_argument("--interval", type=float, default=2.0)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.command == "scan-vod":
        res = scan_vod(args.url, Path(args.project_dir))
        print(json.dumps(res, ensure_ascii=False))
        return 0

    if args.command == "probe-local":
        res = probe_local_video(Path(args.video), Path(args.project_dir))
        print(json.dumps(res, ensure_ascii=False))
        return 0

    if args.command == "loudness-peaks":
        peaks = detect_loudness_peaks(Path(args.video), top_k=args.top_k, min_gap_sec=args.min_gap)
        write_json_atomic(Path(args.output), {"peaks": peaks})
        print(json.dumps({"peaks": peaks}, ensure_ascii=False))
        return 0

    if args.command == "fetch-segments":
        res = fetch_all_candidates(Path(args.project_dir), padding_sec=args.padding, model_size=args.model)
        print(json.dumps({"segments": res}, ensure_ascii=False))
        return 0

    if args.command == "slice-local":
        out = slice_local_segment(Path(args.video), args.start, args.end, Path(args.output))
        print(json.dumps({"output": str(out)}, ensure_ascii=False))
        return 0

    if args.command == "transcribe":
        res = transcribe_segment(Path(args.video), Path(args.output), model_size=args.model)
        print(json.dumps(res, ensure_ascii=False))
        return 0

    if args.command == "contact-sheet":
        out = build_contact_sheet(Path(args.video), Path(args.output), interval_sec=args.interval)
        print(json.dumps({"output": str(out)}, ensure_ascii=False))
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
