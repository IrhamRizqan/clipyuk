import type { CropRect, MotionKeyframe, WordToken } from "../lib/schemas";

export interface KeepSegment {
  sourceStart: number;
  sourceEnd: number;
  outputStart: number;
  outputEnd: number;
}

export interface WordChunk {
  start: number;
  end: number;
  words: WordToken[];
}

const EPS = 1e-4;

export function buildKeepSegments(
  trimStartSec: number,
  trimEndSec: number,
  removeRanges: Array<{ start: number; end: number }>
): KeepSegment[] {
  const lo = Math.max(0, trimStartSec);
  const hi = Math.max(lo + 0.1, trimEndSec);

  const clamped = removeRanges
    .map((r) => ({
      start: Math.max(lo, Math.min(hi, r.start)),
      end: Math.max(lo, Math.min(hi, r.end)),
    }))
    .filter((r) => r.end - r.start > EPS)
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const r of clamped) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end + EPS) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  const kept: KeepSegment[] = [];
  let cursor = lo;
  let outCursor = 0;

  for (const cut of merged) {
    if (cut.start - cursor > EPS) {
      const dur = round4(cut.start - cursor);
      kept.push({
        sourceStart: round4(cursor),
        sourceEnd: round4(cut.start),
        outputStart: round4(outCursor),
        outputEnd: round4(outCursor + dur),
      });
      outCursor = round4(outCursor + dur);
    }
    cursor = Math.max(cursor, cut.end);
  }

  if (hi - cursor > EPS) {
    const dur = round4(hi - cursor);
    kept.push({
      sourceStart: round4(cursor),
      sourceEnd: round4(hi),
      outputStart: round4(outCursor),
      outputEnd: round4(outCursor + dur),
    });
  }

  if (kept.length === 0) {
    return [
      {
        sourceStart: round4(lo),
        sourceEnd: round4(lo + 0.5),
        outputStart: 0,
        outputEnd: 0.5,
      },
    ];
  }

  return kept;
}

export function getTotalOutputDurationSec(keepSegments: KeepSegment[]): number {
  if (keepSegments.length === 0) return 0.5;
  return round4(keepSegments[keepSegments.length - 1].outputEnd);
}

export function mapSourceTimeToOutput(
  sourceSec: number,
  keepSegments: KeepSegment[]
): number | null {
  for (const seg of keepSegments) {
    if (sourceSec >= seg.sourceStart - EPS && sourceSec <= seg.sourceEnd + EPS) {
      const clamped = Math.max(seg.sourceStart, Math.min(seg.sourceEnd, sourceSec));
      return round4(seg.outputStart + (clamped - seg.sourceStart));
    }
  }
  return null;
}

export function remapWordsToOutput(
  words: WordToken[],
  keepSegments: KeepSegment[]
): WordToken[] {
  const result: WordToken[] = [];
  for (const w of words) {
    for (const seg of keepSegments) {
      const overlapStart = Math.max(w.start, seg.sourceStart);
      const overlapEnd = Math.min(w.end, seg.sourceEnd);
      if (overlapEnd - overlapStart >= 0.04) {
        const outStart = round4(seg.outputStart + (overlapStart - seg.sourceStart));
        const outEnd = round4(
          Math.max(outStart + 0.05, seg.outputStart + (overlapEnd - seg.sourceStart))
        );
        result.push({
          ...w,
          start: outStart,
          end: Math.min(seg.outputEnd, outEnd),
        });
        break;
      }
    }
  }
  return result.sort((a, b) => a.start - b.start);
}

export function groupWordsIntoChunks(
  words: WordToken[],
  maxWordsPerChunk = 3,
  maxGapSec = 0.65
): WordChunk[] {
  if (words.length === 0) return [];
  const chunks: WordChunk[] = [];
  let bucket: WordToken[] = [];

  for (const w of words) {
    const prev = bucket[bucket.length - 1];
    if (
      bucket.length >= maxWordsPerChunk ||
      (prev && w.start - prev.end > maxGapSec)
    ) {
      chunks.push({
        start: bucket[0].start,
        end: bucket[bucket.length - 1].end,
        words: bucket,
      });
      bucket = [];
    }
    bucket.push(w);
  }
  if (bucket.length > 0) {
    chunks.push({
      start: bucket[0].start,
      end: bucket[bucket.length - 1].end,
      words: bucket,
    });
  }
  return chunks;
}

export function computeMotionTransform(
  outputSec: number,
  keyframes: MotionKeyframe[]
): {
  scale: number;
  translateX: number;
  translateY: number;
  flashOpacity: number;
  facecamPunchIn: boolean;
} {
  let scale = 1;
  let translateX = 0;
  let translateY = 0;
  let flashOpacity = 0;
  let facecamPunchIn = false;

  for (const kf of keyframes) {
    if (outputSec < kf.startSec || outputSec > kf.endSec) continue;
    const dur = Math.max(0.05, kf.endSec - kf.startSec);
    const progress = (outputSec - kf.startSec) / dur;
    const intensity = kf.intensity ?? 1;

    if (kf.type === "facecam-punch-in") {
      facecamPunchIn = true;
    } else if (kf.type === "zoom-in") {
      const ramp = Math.min(1, progress / 0.18);
      scale = Math.max(scale, 1 + 0.22 * intensity * ramp);
    } else if (kf.type === "shake") {
      const decay = 1 - progress * 0.4;
      translateX += Math.sin(outputSec * 58) * 16 * intensity * decay;
      translateY += Math.cos(outputSec * 47) * 12 * intensity * decay;
      scale = Math.max(scale, 1.04);
    } else if (kf.type === "beat-flash") {
      const env = Math.max(0, 1 - progress);
      flashOpacity = Math.max(flashOpacity, Math.min(1, 0.85 * intensity * env));
    }
  }

  return { scale, translateX, translateY, flashOpacity, facecamPunchIn };
}

export function computeBgmVolume(
  outputSec: number,
  baseVolume: number,
  duckingDb: number,
  remappedWords: WordToken[]
): number {
  if (baseVolume <= 0) return 0;
  const margin = 0.18;
  const isSpeaking = remappedWords.some(
    (w) => outputSec >= w.start - margin && outputSec <= w.end + margin
  );
  if (!isSpeaking) return baseVolume;
  const gain = Math.pow(10, Math.min(0, duckingDb) / 20);
  return round4(baseVolume * gain);
}

export function computeCropBoxStyle(
  crop: CropRect,
  viewportWidth: number,
  viewportHeight: number,
  sourceAspect = 16 / 9
): { width: number; height: number; left: number; top: number } {
  const safeW = Math.max(0.05, crop.w);
  const safeH = Math.max(0.05, crop.h);

  // Determine full virtual source size so the crop region covers viewportWidth x viewportHeight
  const baseWidthFromW = viewportWidth / safeW;
  const baseHeightFromW = baseWidthFromW / sourceAspect;
  const cropPixelHeightAtW = baseHeightFromW * safeH;

  let fullW = baseWidthFromW;
  let fullH = baseHeightFromW;

  if (cropPixelHeightAtW < viewportHeight) {
    fullH = viewportHeight / safeH;
    fullW = fullH * sourceAspect;
  }

  const cropCenterX = (crop.x + safeW / 2) * fullW;
  const cropCenterY = (crop.y + safeH / 2) * fullH;

  const left = Math.min(0, Math.max(viewportWidth - fullW, viewportWidth / 2 - cropCenterX));
  const top = Math.min(0, Math.max(viewportHeight - fullH, viewportHeight / 2 - cropCenterY));

  return {
    width: fullW,
    height: fullH,
    left,
    top,
  };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
