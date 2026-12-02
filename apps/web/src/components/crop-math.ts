import type { CropRect } from "../lib/schemas";

const MIN_SIZE = 0.05;

export function clampCropRect(rect: CropRect): CropRect {
  const w = round3(Math.max(MIN_SIZE, Math.min(1, rect.w)));
  const h = round3(Math.max(MIN_SIZE, Math.min(1, rect.h)));
  const x = round3(Math.max(0, Math.min(1 - w, rect.x)));
  const y = round3(Math.max(0, Math.min(1 - h, rect.y)));
  return { x, y, w, h };
}

export type CropDragMode = "move" | "resize-se";

export function applyCropDragDelta(
  origin: CropRect,
  mode: CropDragMode,
  dxNorm: number,
  dyNorm: number
): CropRect {
  if (mode === "move") {
    return clampCropRect({
      ...origin,
      x: origin.x + dxNorm,
      y: origin.y + dyNorm,
    });
  }
  const newW = Math.max(MIN_SIZE, Math.min(1 - origin.x, origin.w + dxNorm));
  const newH = Math.max(MIN_SIZE, Math.min(1 - origin.y, origin.h + dyNorm));
  return clampCropRect({
    x: origin.x,
    y: origin.y,
    w: newW,
    h: newH,
  });
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
