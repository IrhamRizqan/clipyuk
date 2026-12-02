import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { DEFAULT_CROP_CONFIG, type ProjectClipsFile } from "../../../lib/schemas";
import { createProject } from "../../../lib/store";
import { GET as assetsGET, POST as assetsPOST } from "../assets/route";
import { GET as campaignsGET } from "../campaigns/route";
import { POST as campaignUploadPOST } from "../campaigns/[id]/upload/route";
import { GET as mediaGET } from "../media/[...path]/route";
import { GET as projectGET, PATCH as projectPATCH } from "../projects/[id]/route";
import { PATCH as clipsPATCH, PUT as clipsPUT } from "../projects/[id]/clips/route";
import { POST as projectsPOST } from "../projects/route";
import { GET as watchGET } from "../projects/[id]/watch/route";

let tempDataDir = "";

beforeEach(async () => {
  tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "clipyuk-api-test-"));
  process.env.CLIPYUK_DATA_DIR = tempDataDir;
});

afterEach(async () => {
  delete process.env.CLIPYUK_DATA_DIR;
  if (tempDataDir) {
    await fs.rm(tempDataDir, { recursive: true, force: true });
  }
});

test("GET /api/media serves byte ranges (206) and rejects traversal (403)", async () => {
  // Review Focus #5b
  const sfxDir = path.join(tempDataDir, "assets", "sfx");
  await fs.mkdir(sfxDir, { recursive: true });
  await fs.writeFile(path.join(sfxDir, "test.bin"), Buffer.from("0123456789"));

  const okRes = await mediaGET(
    new Request("http://localhost/api/media/assets/sfx/test.bin", {
      headers: { range: "bytes=0-3" },
    }),
    { params: Promise.resolve({ path: ["assets", "sfx", "test.bin"] }) }
  );
  expect(okRes.status).toBe(206);
  expect(okRes.headers.get("content-range")).toBe("bytes 0-3/10");
  const chunk = Buffer.from(await okRes.arrayBuffer()).toString("utf-8");
  expect(chunk).toBe("0123");

  const badRes = await mediaGET(
    new Request("http://localhost/api/media/../package.json"),
    { params: Promise.resolve({ path: ["..", "package.json"] }) }
  );
  expect(badRes.status).toBe(403);
});

test("Campaign and Project clips CRUD + watch revision increment on save", async () => {
  const campaignsRes = await campaignsGET();
  const { campaigns } = await campaignsRes.json();
  expect(campaigns.some((c: { id: string }) => c.id === "windah-gtavi-motionklip")).toBe(true);

  const proj = await createProject({
    title: "Test Live Windah",
    type: "youtube-live",
    sourceUrl: "https://youtube.com/watch?v=live1",
  });

  const sampleClipsFile: ProjectClipsFile = {
    projectId: proj.id,
    defaultCrop: DEFAULT_CROP_CONFIG,
    clips: [
      {
        id: "clip-1",
        title: "Momen Kocak",
        status: "draft",
        viralityScore: { total: 91, hook: 90, pacing: 92, memePotential: 91, reasoning: "Lucu" },
        compliance: { passed: true, notes: [] },
        segmentPath: `projects/${proj.id}/segments/seg-1/clip.mp4`,
        trimStartSec: 0,
        trimEndSec: 18,
        removeRanges: [],
        layout: "meme-letterbox",
        crop: DEFAULT_CROP_CONFIG,
        hook: { enabled: true, style: "white-top-strip", text: "KOCAK", startSec: 0, endSec: 4 },
        captions: { enabled: true, preset: "submagic-pop", positionY: 0.74, words: [] },
        keyframes: [],
        overlays: [],
        sfx: [],
        bgm: { assetPath: "", volume: 0.2, duckingDb: -12 },
        includeOutro: true,
        postCopy: { caption: "Wkwk", commentBait: "Setuju?", hashtags: ["#windahbasudara"] },
      },
    ],
  };

  const putRes = await clipsPUT(
    new Request(`http://localhost/api/projects/${proj.id}/clips`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(sampleClipsFile),
    }),
    { params: Promise.resolve({ id: proj.id }) }
  );
  expect(putRes.status).toBe(200);

  const watchRes = await watchGET(new Request("http://localhost"), {
    params: Promise.resolve({ id: proj.id }),
  });
  expect((await watchRes.json()).clipCount).toBe(1);

  const patchRes = await projectPATCH(
    new Request(`http://localhost/api/projects/${proj.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        defaultCrop: {
          facecam: { x: 0.65, y: 0.6, w: 0.3, h: 0.35 },
          gameplay: { x: 0, y: 0, w: 1, h: 1 },
        },
      }),
    }),
    { params: Promise.resolve({ id: proj.id }) }
  );
  expect(patchRes.status).toBe(200);

  const detailRes = await projectGET(new Request("http://localhost"), {
    params: Promise.resolve({ id: proj.id }),
  });
  const detail = await detailRes.json();
  expect(detail.project.defaultCrop.facecam.x).toBe(0.65);
  expect(detail.clipsFile.clips[0].crop.facecam.x).toBe(0.65);
});

test("Asset and Campaign multipart uploads persist files inside data/", async () => {
  const memeForm = new FormData();
  memeForm.set("category", "memes");
  memeForm.set("file", new File([Buffer.from("PNGDATA")], "verrel-pose.png", { type: "image/png" }));

  const uploadRes = await assetsPOST(
    new Request("http://localhost/api/assets", { method: "POST", body: memeForm })
  );
  expect(uploadRes.status).toBe(201);

  const listRes = await assetsGET(new Request("http://localhost/api/assets?category=memes"));
  const listJson = await listRes.json();
  expect(listJson.assets.some((a: { name: string }) => a.name === "verrel-pose.png")).toBe(true);

  const wmForm = new FormData();
  wmForm.set("role", "watermark");
  wmForm.set("file", new File([Buffer.from("WMDATA")], "watermark.png", { type: "image/png" }));

  const wmRes = await campaignUploadPOST(
    new Request("http://localhost/api/campaigns/windah-gtavi-motionklip/upload", {
      method: "POST",
      body: wmForm,
    }),
    { params: Promise.resolve({ id: "windah-gtavi-motionklip" }) }
  );
  expect(wmRes.status).toBe(200);
  const wmJson = await wmRes.json();
  expect(wmJson.campaign.watermark.assetPath).toContain("watermark.png");
});

test("PATCH /api/projects/[id]/clips updates single clip without overwriting concurrent Agent clips and failed POST cleans ghost project", async () => {
  const proj = await createProject({
    title: "Concurrent Test",
    type: "youtube-vod",
    sourceUrl: "https://youtube.com/watch?v=1",
  });
  const makeClip = (id: string, title: string) => ({
    id,
    title,
    status: "draft" as const,
    viralityScore: { total: 88, hook: 88, pacing: 88, memePotential: 88, reasoning: "" },
    compliance: { passed: true, notes: [] },
    segmentPath: `projects/${proj.id}/segments/s1/clip.mp4`,
    trimStartSec: 0,
    trimEndSec: 15,
    removeRanges: [],
    layout: "meme-letterbox" as const,
    crop: DEFAULT_CROP_CONFIG,
    hook: { enabled: true, style: "white-top-strip" as const, text: "H", startSec: 0, endSec: 3 },
    captions: { enabled: true, preset: "submagic-pop" as const, positionY: 0.74, words: [] },
    keyframes: [],
    overlays: [],
    sfx: [],
    bgm: { assetPath: "", volume: 0.2, duckingDb: -12 },
    includeOutro: true,
    postCopy: { caption: "", commentBait: "", hashtags: [] },
  });

  await clipsPUT(
    new Request(`http://localhost/api/projects/${proj.id}/clips`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        projectId: proj.id,
        defaultCrop: DEFAULT_CROP_CONFIG,
        clips: [makeClip("c1", "Original 1"), makeClip("c2", "Agent Added 2")],
      }),
    }),
    { params: Promise.resolve({ id: proj.id }) }
  );

  const patchRes = await clipsPATCH(
    new Request(`http://localhost/api/projects/${proj.id}/clips`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clip: makeClip("c1", "Studio Edited 1") }),
    }),
    { params: Promise.resolve({ id: proj.id }) }
  );
  expect(patchRes.status).toBe(200);
  const afterPatch = await patchRes.json();
  expect(afterPatch.clips).toHaveLength(2);
  expect(afterPatch.clips.find((c: { id: string }) => c.id === "c1").title).toBe("Studio Edited 1");
  expect(afterPatch.clips.find((c: { id: string }) => c.id === "c2").title).toBe("Agent Added 2");

  // Failed local-file intake with missing path cleans up ghost folder
  const failRes = await projectsPOST(
    new Request("http://localhost/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "local-file",
        title: "Ghost",
        localPath: "C:\\nonexistent\\missing_12345.mp4",
      }),
    })
  );
  expect(failRes.status).toBe(400);
  const entries = await fs.readdir(path.join(tempDataDir, "projects"));
  expect(entries).toEqual([proj.id]);
});

