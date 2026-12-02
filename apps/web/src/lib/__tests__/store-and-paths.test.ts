import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { buildAgentCurationPrompt } from "../agent-prompt";
import { PathTraversalError, resolveDataPath, toDataRelativePath } from "../paths";
import { ClipPlanSchema, DEFAULT_CROP_CONFIG, type ClipPlan } from "../schemas";
import {
  createProject,
  getProjectClips,
  getProjectLiveState,
  getProjectRevision,
  listCampaigns,
  saveProjectClips,
  updateProjectCrop,
  writeJsonAtomic,
} from "../store";

let tempDataDir = "";

beforeEach(async () => {
  tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "clipyuk-store-test-"));
  process.env.CLIPYUK_DATA_DIR = tempDataDir;
});

afterEach(async () => {
  delete process.env.CLIPYUK_DATA_DIR;
  if (tempDataDir) {
    await fs.rm(tempDataDir, { recursive: true, force: true });
  }
});

const sampleMemeLetterboxClip: ClipPlan = {
  id: "clip-verrel-1",
  title: "Mirip Verrel Bramasta",
  status: "draft",
  viralityScore: {
    total: 92,
    hook: 95,
    pacing: 90,
    memePotential: 94,
    reasoning: "Pose jongkok nunjuk persis meme Verrel Bramasta + reaksi cepat.",
  },
  compliance: {
    passed: true,
    notes: ["Gameplay + Windah visible", "Clean context"],
  },
  segmentPath: "projects/proj-1/segments/cand-1/clip.mp4",
  trimStartSec: 0,
  trimEndSec: 28,
  removeRanges: [{ start: 6.0, end: 6.8 }],
  layout: "meme-letterbox",
  crop: DEFAULT_CROP_CONFIG,
  hook: {
    enabled: true,
    style: "floating-meme",
    text: '"verrel bramasta"',
    startSec: 0,
    endSec: 17,
  },
  captions: {
    enabled: true,
    preset: "submagic-pop",
    positionY: 0.74,
    words: [
      { text: "Verrel", start: 12.2, end: 12.6, emphasis: true, color: "#C8F542" },
      { text: "Bramasta", start: 12.65, end: 13.3, emphasis: true, color: "#C8F542" },
    ],
  },
  keyframes: [
    { id: "kf-1", type: "facecam-punch-in", startSec: 17.0, endSec: 26.0, intensity: 1 },
  ],
  overlays: [
    {
      id: "ov-1",
      label: "Meme Verrel",
      kind: "image",
      assetPath: "",
      placeholderPrompt: "Foto Verrel Bramasta pakai rompi taktis nunjuk ke bawah",
      startSec: 18.0,
      endSec: 26.0,
      x: 0.52,
      y: 0.44,
      width: 0.42,
      opacity: 0.45,
      fadeInSec: 0.3,
      fadeOutSec: 0.4,
      animation: "fade",
    },
  ],
  sfx: [
    { id: "sfx-1", assetPath: "assets/sfx/vine-boom.wav", startSec: 18.0, volume: 0.8 },
  ],
  bgm: {
    assetPath: "",
    volume: 0.25,
    duckingDb: -12,
  },
  includeOutro: true,
  postCopy: {
    caption: "Kok bisa pas banget posenya",
    commentBait: "Mirip berapa persen nih menurut kalian?",
    hashtags: ["#windahbasudara", "#GTAVI", "#windahGTAVI", "#motionklip", "#ezklip"],
  },
};

test("resolveDataPath normalizes Windows slashes and blocks path traversal", () => {
  // Review Focus #5a
  const valid = resolveDataPath("campaigns\\windah-gtavi-motionklip\\campaign.json");
  expect(valid).toContain("windah-gtavi-motionklip");
  expect(toDataRelativePath(valid)).toBe("campaigns/windah-gtavi-motionklip/campaign.json");
  expect(() => resolveDataPath("../package.json")).toThrow(PathTraversalError);
  expect(() => resolveDataPath("projects/../../etc/passwd")).toThrow(PathTraversalError);
  expect(() => resolveDataPath("C:\\Windows\\System32\\cmd.exe")).toThrow(PathTraversalError);
});

test("ClipPlanSchema validates all 4 layouts, image/gif overlays, and rejects invalid layout", () => {
  for (const layout of ["meme-letterbox", "split-gaming", "gameplay-pip", "talking-head"] as const) {
    const parsed = ClipPlanSchema.parse({ ...sampleMemeLetterboxClip, layout });
    expect(parsed.layout).toBe(layout);
  }
  expect(sampleMemeLetterboxClip.overlays[0].kind).toBe("image");
  expect(() =>
    ClipPlanSchema.parse({ ...sampleMemeLetterboxClip, layout: "unknown" })
  ).toThrow();
});

test("store atomically saves and reads projects, clips, and builds Agent curation prompt", async () => {
  const campaigns = await listCampaigns();
  expect(campaigns.some((c) => c.id === "windah-gtavi-motionklip")).toBe(true);
  const windahCampaign = campaigns.find((c) => c.id === "windah-gtavi-motionklip")!;

  const proj = await createProject({
    title: "Windah GTA 6 Ep 1",
    type: "youtube-vod",
    sourceUrl: "https://youtube.com/watch?v=1",
    campaignId: "windah-gtavi-motionklip",
  });
  await updateProjectCrop(proj.id, {
    facecam: { x: 0.72, y: 0.65, w: 0.26, h: 0.32 },
    gameplay: { x: 0.0, y: 0.0, w: 1.0, h: 1.0 },
  });
  await saveProjectClips(proj.id, {
    projectId: proj.id,
    defaultCrop: DEFAULT_CROP_CONFIG,
    clips: [sampleMemeLetterboxClip],
  });
  const loaded = await getProjectClips(proj.id);
  expect(loaded.clips).toHaveLength(1);
  const rev = await getProjectRevision(proj.id);
  expect(rev.clipCount).toBe(1);
  expect(rev.updatedAt).toBeGreaterThan(0);

  const prompt = buildAgentCurationPrompt({
    projectId: proj.id,
    stage: "curate",
    campaign: windahCampaign,
    topicHint: "momen kocak verrel",
  });
  expect(prompt).toContain("playbook/viral-playbook.md");
  expect(prompt).toContain("#windahbasudara #GTAVI #windahGTAVI #motionklip #ezklip");
  expect(prompt).toContain("momen kocak verrel");
});

test("getProjectLiveState marks stale running heartbeat as stopped and getProjectRevision tracks segment manifests", async () => {
  const proj = await createProject({
    title: "Live Heartbeat Test",
    type: "youtube-live",
    sourceUrl: "https://youtube.com/watch?v=live",
  });
  const projDir = resolveDataPath(`projects/${proj.id}`);
  await writeJsonAtomic(path.join(projDir, "live-state.json"), {
    status: "running",
    updatedAt: "2020-01-01T00:00:00.000Z",
    segmentCount: 5,
    bufferedSec: 50,
    diskBytes: 1000,
  });

  const liveState = await getProjectLiveState(proj.id);
  expect(liveState.status).toBe("stopped");

  const revBefore = await getProjectRevision(proj.id);
  await new Promise((r) => setTimeout(r, 25));
  await writeJsonAtomic(path.join(projDir, "segments", "seg-001", "manifest.json"), {
    id: "seg-001",
  });
  const revAfter = await getProjectRevision(proj.id);
  expect(revAfter.updatedAt).toBeGreaterThan(revBefore.updatedAt);
  expect(revAfter.segmentIds).toContain("seg-001");
});
