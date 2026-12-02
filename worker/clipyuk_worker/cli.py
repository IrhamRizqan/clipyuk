from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .bins import write_json_atomic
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

    return 1


if __name__ == "__main__":
    sys.exit(main())
