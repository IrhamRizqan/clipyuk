import { expect, test } from "vitest";
import { applyCropDragDelta, clampCropRect } from "../crop-math";

test("clampCropRect and applyCropDragDelta keep facecam/gameplay boxes strictly inside 0..1", () => {
  expect(clampCropRect({ x: -0.2, y: 0.9, w: 0.5, h: 0.4 })).toEqual({
    x: 0,
    y: 0.6,
    w: 0.5,
    h: 0.4,
  });

  const moved = applyCropDragDelta(
    { x: 0.7, y: 0.65, w: 0.25, h: 0.3 },
    "move",
    0.2,
    0.2
  );
  expect(moved).toEqual({ x: 0.75, y: 0.7, w: 0.25, h: 0.3 });

  const resized = applyCropDragDelta(
    { x: 0.7, y: 0.65, w: 0.25, h: 0.3 },
    "resize-se",
    -0.5,
    0.5
  );
  expect(resized.w).toBeCloseTo(0.05, 3);
  expect(resized.h).toBeCloseTo(0.35, 3);
});
