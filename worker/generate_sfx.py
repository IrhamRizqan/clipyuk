"""Synthesize a clean, royalty-free 48kHz stereo WAV starter SFX pack for ClipYuk."""

from __future__ import annotations

import math
import random
import struct
import sys
import wave
from pathlib import Path

SAMPLE_RATE = 48000


def _write_stereo_wav(path: Path, samples: list[float]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        buf = bytearray()
        for s in samples:
            clamped = max(-0.98, min(0.98, s))
            pcm = int(clamped * 32767)
            buf.extend(struct.pack("<hh", pcm, pcm))
        wf.writeframes(bytes(buf))
    return path


def generate_starter_sfx(output_dir: Path) -> list[Path]:
    rng = random.Random(42)
    created: list[Path] = []

    # 1. vine-boom.wav: sub-bass pitch drop + punchy harmonic saturation (1.1s)
    n_boom = int(SAMPLE_RATE * 1.1)
    boom: list[float] = []
    phase = 0.0
    for i in range(n_boom):
        t = i / SAMPLE_RATE
        freq = 42.0 + 95.0 * math.exp(-t * 9.0)
        phase += 2.0 * math.pi * freq / SAMPLE_RATE
        env = math.exp(-t * 3.2) * min(1.0, t / 0.006)
        raw = math.sin(phase) + 0.35 * math.sin(2.0 * phase)
        boom.append(math.tanh(raw * 1.9) * env * 0.92)
    created.append(_write_stereo_wav(output_dir / "vine-boom.wav", boom))

    # 2. whoosh.wav: filtered noise sweep for fast punch-in transitions (0.38s)
    n_whoosh = int(SAMPLE_RATE * 0.38)
    whoosh: list[float] = []
    prev = 0.0
    for i in range(n_whoosh):
        t = i / SAMPLE_RATE
        u = i / n_whoosh
        alpha = 0.06 + 0.55 * math.sin(math.pi * u)
        white = rng.uniform(-1.0, 1.0)
        prev = prev + alpha * (white - prev)
        env = math.sin(math.pi * u) ** 1.4
        whoosh.append(prev * env * 0.85)
    created.append(_write_stereo_wav(output_dir / "whoosh.wav", whoosh))

    # 3. pop.wav: snappy UI/meme pop bubble (0.14s)
    n_pop = int(SAMPLE_RATE * 0.14)
    pop: list[float] = []
    phase = 0.0
    for i in range(n_pop):
        t = i / SAMPLE_RATE
        freq = 260.0 + 620.0 * (t / 0.14)
        phase += 2.0 * math.pi * freq / SAMPLE_RATE
        env = math.exp(-t * 24.0) * min(1.0, t / 0.004)
        pop.append(math.sin(phase) * env * 0.85)
    created.append(_write_stereo_wav(output_dir / "pop.wav", pop))

    # 4. ding.wav: bright comedic realization chime (0.75s)
    n_ding = int(SAMPLE_RATE * 0.75)
    ding: list[float] = []
    for i in range(n_ding):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 5.2) * min(1.0, t / 0.003)
        val = 0.65 * math.sin(2 * math.pi * 1318.5 * t) + 0.35 * math.sin(2 * math.pi * 2637.0 * t)
        ding.append(val * env * 0.8)
    created.append(_write_stereo_wav(output_dir / "ding.wav", ding))

    # 5. record-scratch.wav: abrupt comedic cutoff stinger (0.32s)
    n_scratch = int(SAMPLE_RATE * 0.32)
    scratch: list[float] = []
    phase = 0.0
    for i in range(n_scratch):
        t = i / SAMPLE_RATE
        freq = 900.0 - 700.0 * (t / 0.32) + 180.0 * math.sin(95.0 * t)
        phase += 2.0 * math.pi * max(80.0, freq) / SAMPLE_RATE
        grit = 0.35 * rng.uniform(-1.0, 1.0)
        env = min(1.0, t / 0.008) * min(1.0, (0.32 - t) / 0.03)
        scratch.append(math.tanh((math.sin(phase) + grit) * 1.5) * env * 0.75)
    created.append(_write_stereo_wav(output_dir / "record-scratch.wav", scratch))

    return created


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data/assets/sfx")
    files = generate_starter_sfx(target)
    for f in files:
        print(f"Generated {f} ({f.stat().st_size} bytes)")
