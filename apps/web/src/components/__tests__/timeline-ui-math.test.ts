import { expect, test } from "vitest";
import { pxRatioToTimeSec, spanStylePercent } from "../timeline-ui-math";

test("pxRatioToTimeSec and spanStylePercent clamp timeline blocks cleanly", () => {
  expect(pxRatioToTimeSec(-0.2, 20)).toBe(0);
  expect(pxRatioToTimeSec(0.5, 20)).toBe(10);
  expect(pxRatioToTimeSec(1.4, 20)).toBe(20);

  expect(spanStylePercent(4, 9, 20)).toEqual({
    leftPct: 20,
    widthPct: 25,
  });

  expect(spanStylePercent(18, 25, 20)).toEqual({
    leftPct: 90,
    widthPct: 10,
  });
});
