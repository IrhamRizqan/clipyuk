import { expect, test } from "vitest";
import {
  buildKeepSegments,
  computeBgmVolume,
  computeCropBoxStyle,
  computeMotionTransform,
  getTotalOutputDurationSec,
  groupWordsIntoChunks,
  mapSourceTimeToOutput,
  remapWordsToOutput,
} from "../timeline-math";

test("buildKeepSegments and remapWordsToOutput handle overlapping and boundary jump-cuts cleanly", () => {
  // Review Focus #2: jump-cut removeRanges colliding with words & trim edges
  const kept = buildKeepSegments(2.0, 12.0, [
    { start: 0.0, end: 2.5 }, // overlaps trimStart
    { start: 5.0, end: 7.0 }, // middle silence
    { start: 6.5, end: 7.5 }, // overlapping range
    { start: 11.5, end: 15.0 }, // overlaps trimEnd
  ]);
  expect(kept).toEqual([
    { sourceStart: 2.5, sourceEnd: 5.0, outputStart: 0.0, outputEnd: 2.5 },
    { sourceStart: 7.5, sourceEnd: 11.5, outputStart: 2.5, outputEnd: 6.5 },
  ]);
  expect(getTotalOutputDurationSec(kept)).toBeCloseTo(6.5, 3);
  expect(mapSourceTimeToOutput(8.5, kept)).toBeCloseTo(3.5, 3);
  expect(mapSourceTimeToOutput(6.0, kept)).toBeNull();

  const remapped = remapWordsToOutput(
    [
      { text: "cut-me", start: 5.2, end: 6.0, emphasis: false },
      { text: "straddle", start: 4.8, end: 5.4, emphasis: true },
      { text: "after", start: 8.0, end: 8.5, emphasis: false },
    ],
    kept
  );
  expect(remapped.map((w) => w.text)).toEqual(["straddle", "after"]);
  expect(remapped[0]).toMatchObject({ start: 2.3, end: 2.5 });
  expect(remapped[1]).toMatchObject({ start: 3.0, end: 3.5 });

  const chunks = groupWordsIntoChunks(remapped, 3);
  expect(chunks).toHaveLength(1);
});

test("computeMotionTransform triggers facecam punch-in and smooth zoom/shake/flash", () => {
  const active = computeMotionTransform(4.5, [
    { id: "k1", type: "facecam-punch-in", startSec: 4.0, endSec: 6.0, intensity: 1 },
    { id: "k2", type: "beat-flash", startSec: 4.4, endSec: 4.6, intensity: 0.8 },
  ]);
  expect(active.facecamPunchIn).toBe(true);
  expect(active.flashOpacity).toBeGreaterThan(0);

  const zoomShake = computeMotionTransform(2.5, [
    { id: "k3", type: "zoom-in", startSec: 2.0, endSec: 3.0, intensity: 1 },
    { id: "k4", type: "shake", startSec: 2.0, endSec: 3.0, intensity: 1 },
  ]);
  expect(zoomShake.scale).toBeGreaterThan(1.1);

  const idle = computeMotionTransform(1.0, [
    { id: "k1", type: "facecam-punch-in", startSec: 4.0, endSec: 6.0, intensity: 1 },
  ]);
  expect(idle).toEqual({
    scale: 1,
    translateX: 0,
    translateY: 0,
    flashOpacity: 0,
    facecamPunchIn: false,
  });
});

test("computeBgmVolume ducks during spoken words and restores during silence", () => {
  const words = [{ text: "halo", start: 2.0, end: 3.0, emphasis: false }];
  const duringSpeech = computeBgmVolume(2.5, 0.4, -12, words);
  const duringSilence = computeBgmVolume(5.0, 0.4, -12, words);
  expect(duringSpeech).toBeLessThan(0.15);
  expect(duringSilence).toBeCloseTo(0.4, 2);
});

test("computeCropBoxStyle scales normalized source crop to fill target viewport", () => {
  const style = computeCropBoxStyle(
    { x: 0.75, y: 0.5, w: 0.25, h: 0.5 },
    1080,
    608
  );
  expect(style.width).toBeCloseTo(4320, 1);
  expect(style.left).toBeCloseTo(-3240, 1);
});
