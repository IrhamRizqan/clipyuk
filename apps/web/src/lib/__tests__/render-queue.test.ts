import path from "node:path";
import { expect, test } from "vitest";
import { DEFAULT_CROP_CONFIG, type CampaignPreset, type ClipPlan } from "../schemas";
import { RenderQueue, type LoadedJobContext } from "../render-queue";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const sampleClip = (id: string): ClipPlan => ({
  id,
  title: `Clip ${id}`,
  status: "draft",
  viralityScore: { total: 90, hook: 90, pacing: 90, memePotential: 90, reasoning: "" },
  compliance: { passed: true, notes: [] },
  segmentPath: `projects/proj-1/segments/${id}/clip.mp4`,
  trimStartSec: 0,
  trimEndSec: 12,
  removeRanges: [],
  layout: "meme-letterbox",
  crop: DEFAULT_CROP_CONFIG,
  hook: { enabled: true, style: "white-top-strip", text: "HOOK", startSec: 0, endSec: 3 },
  captions: { enabled: true, preset: "submagic-pop", positionY: 0.74, words: [] },
  keyframes: [],
  overlays: [],
  sfx: [],
  bgm: { assetPath: "", volume: 0.2, duckingDb: -12 },
  includeOutro: true,
  postCopy: { caption: "", commentBait: "", hashtags: [] },
});

const campaignWithOutro: CampaignPreset = {
  id: "windah-gtavi-motionklip",
  name: "Windah GTA VI",
  defaultLayout: "meme-letterbox",
  watermark: { assetPath: "", anchor: "frame-bottom-center", offsetX: 0, offsetY: 0, scale: 0.48, opacity: 0.95 },
  outro: { assetPath: "campaigns/windah-gtavi-motionklip/assets/outro.mp4", cleanConcat: true },
  hashtags: ["#windahbasudara"],
  rules: [],
  bonusAssets: [],
};

const fakeContextWithOutro = async (projectId: string, clipId: string): Promise<LoadedJobContext> => ({
  projectId,
  clip: sampleClip(clipId),
  campaign: campaignWithOutro,
  outroAbsPath: `C:/fake/outro.mp4`,
  tempMainAbsPath: `C:/fake/${clipId}.temp.mp4`,
  finalExportAbsPath: `C:/fake/exports/${clipId}.mp4`,
  finalExportRelPath: `projects/${projectId}/exports/${clipId}.mp4`,
});

test("RenderQueue executes jobs strictly sequentially and appends campaign outro when configured", async () => {
  const executionOrder: string[] = [];
  const marked: string[] = [];

  const queue = new RenderQueue({
    runRemotion: async (ctx, _signal, onProgress) => {
      executionOrder.push(`start:${ctx.clip.id}`);
      onProgress(0.5);
      await delay(30);
      executionOrder.push(`end:${ctx.clip.id}`);
    },
    runOutroConcat: async (_main, _outro, out) => {
      executionOrder.push(`outro:${path.basename(out)}`);
    },
    loadJobContext: fakeContextWithOutro,
    markClipRendered: async (_projId, clipId, relPath) => {
      marked.push(`${clipId}->${relPath}`);
    },
    cleanupTempFile: async () => {},
  });

  const j1 = queue.enqueue("proj-1", "clip-1", "Clip 1");
  const j2 = queue.enqueue("proj-1", "clip-2", "Clip 2");
  await queue.waitForIdle();

  expect(executionOrder).toEqual([
    "start:clip-1",
    "end:clip-1",
    "outro:clip-1.mp4",
    "start:clip-2",
    "end:clip-2",
    "outro:clip-2.mp4",
  ]);
  expect(queue.getJob(j1.id)?.status).toBe("done");
  expect(queue.getJob(j2.id)?.status).toBe("done");
  expect(marked).toHaveLength(2);
});

test("RenderQueue supports cancelling a queued job without blocking remaining jobs", async () => {
  const queue = new RenderQueue({
    runRemotion: async (_ctx, _signal, onProgress) => {
      onProgress(0.4);
      await delay(40);
    },
    runOutroConcat: async () => {},
    loadJobContext: fakeContextWithOutro,
    markClipRendered: async () => {},
    cleanupTempFile: async () => {},
  });

  const j1 = queue.enqueue("proj-1", "clip-1", "Clip 1");
  const j2 = queue.enqueue("proj-1", "clip-2", "Clip 2");
  const j3 = queue.enqueue("proj-1", "clip-3", "Clip 3");

  expect(queue.cancelJob(j2.id)).toBe(true);
  await queue.waitForIdle();

  expect(queue.getJob(j1.id)?.status).toBe("done");
  expect(queue.getJob(j2.id)?.status).toBe("cancelled");
  expect(queue.getJob(j3.id)?.status).toBe("done");
});

test("RenderQueue cleans up temp file when outro concat throws", async () => {
  const cleaned: string[] = [];
  const queue = new RenderQueue({
    runRemotion: async () => {},
    runOutroConcat: async () => {
      throw new Error("concat boom");
    },
    loadJobContext: fakeContextWithOutro,
    markClipRendered: async () => {},
    cleanupTempFile: async (f) => {
      cleaned.push(f);
    },
  });
  const j = queue.enqueue("proj-1", "clip-err", "Err Clip");
  await queue.waitForIdle();
  expect(queue.getJob(j.id)?.status).toBe("failed");
  expect(cleaned).toContain("C:/fake/clip-err.temp.mp4");
});

