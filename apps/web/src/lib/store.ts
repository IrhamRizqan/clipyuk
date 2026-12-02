import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getDataRoot, resolveDataPath, toDataRelativePath } from "./paths";
import {
  CampaignPresetSchema,
  ClipPlanSchema,
  DEFAULT_CROP_CONFIG,
  LiveStateSchema,
  ProjectClipsFileSchema,
  ProjectSourceSchema,
  type CampaignPreset,
  type ClipPlan,
  type CropConfig,
  type LiveState,
  type ProjectClipsFile,
  type ProjectSource,
  type ProjectType,
} from "./schemas";

const STARTER_WINDAH_CAMPAIGN: CampaignPreset = {
  id: "windah-gtavi-motionklip",
  name: "Windah GTA VI - Motion Klip",
  defaultLayout: "meme-letterbox",
  watermark: {
    assetPath: "",
    anchor: "frame-bottom-center",
    offsetX: 0,
    offsetY: 0,
    scale: 0.48,
    opacity: 0.95,
  },
  outro: {
    assetPath: "",
    cleanConcat: true,
  },
  hashtags: [
    "#windahbasudara",
    "#GTAVI",
    "#windahGTAVI",
    "#motionklip",
    "#ezklip",
  ],
  rules: [
    "Must show Windah Basudara playing GTA VI (Gameplay + Facecam visible)",
    "Mandatory watermark applied according to placement guide",
    "Mandatory 3-second outro appended cleanly at the end with NO filters/effects",
    "Must include value-added editing (no raw reupload)",
    "No SARA, excessive profanity, negative brand narratives, or misleading context",
  ],
  bonusAssets: [],
};

export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${crypto.randomBytes(4).toString("hex")}`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tmpPath, filePath);
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function ensureStarterData(): Promise<void> {
  const root = getDataRoot();
  await fs.mkdir(path.join(root, "campaigns"), { recursive: true });
  await fs.mkdir(path.join(root, "projects"), { recursive: true });
  await fs.mkdir(path.join(root, "assets", "sfx"), { recursive: true });
  await fs.mkdir(path.join(root, "assets", "bgm"), { recursive: true });
  await fs.mkdir(path.join(root, "assets", "memes"), { recursive: true });

  const starterFile = resolveDataPath("campaigns/windah-gtavi-motionklip/campaign.json");
  if (!(await fileExists(starterFile))) {
    await writeJsonAtomic(starterFile, STARTER_WINDAH_CAMPAIGN);
  }
}

export async function listCampaigns(): Promise<CampaignPreset[]> {
  await ensureStarterData();
  const dir = resolveDataPath("campaigns");
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const campaigns: CampaignPreset[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const cfgFile = path.join(dir, entry.name, "campaign.json");
    if (await fileExists(cfgFile)) {
      const raw = JSON.parse(await fs.readFile(cfgFile, "utf-8"));
      campaigns.push(CampaignPresetSchema.parse(raw));
    }
  }
  return campaigns.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCampaign(id: string): Promise<CampaignPreset | null> {
  await ensureStarterData();
  const cfgFile = resolveDataPath(`campaigns/${id}/campaign.json`);
  if (!(await fileExists(cfgFile))) return null;
  const raw = JSON.parse(await fs.readFile(cfgFile, "utf-8"));
  return CampaignPresetSchema.parse(raw);
}

export async function saveCampaign(campaign: CampaignPreset): Promise<CampaignPreset> {
  const parsed = CampaignPresetSchema.parse(campaign);
  const cfgFile = resolveDataPath(`campaigns/${parsed.id}/campaign.json`);
  await writeJsonAtomic(cfgFile, parsed);
  return parsed;
}

export async function deleteCampaign(id: string): Promise<void> {
  const dir = resolveDataPath(`campaigns/${id}`);
  await fs.rm(dir, { recursive: true, force: true });
}

export interface CreateProjectInput {
  id?: string;
  title: string;
  type: ProjectType;
  campaignId?: string;
  sourceUrl?: string;
  localPath?: string;
}

export async function createProject(input: CreateProjectInput): Promise<ProjectSource> {
  await ensureStarterData();
  const slug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28);
  const id = input.id || `${slug || "proj"}-${crypto.randomBytes(3).toString("hex")}`;
  const projDir = resolveDataPath(`projects/${id}`);
  await fs.mkdir(path.join(projDir, "segments"), { recursive: true });
  await fs.mkdir(path.join(projDir, "exports"), { recursive: true });

  const source: ProjectSource = ProjectSourceSchema.parse({
    id,
    title: input.title,
    type: input.type,
    campaignId: input.campaignId || "windah-gtavi-motionklip",
    createdAt: new Date().toISOString(),
    sourceUrl: input.sourceUrl,
    localPath: input.localPath,
    durationSec: 0,
    defaultCrop: DEFAULT_CROP_CONFIG,
  });

  await writeJsonAtomic(path.join(projDir, "source.json"), source);
  const emptyClips: ProjectClipsFile = {
    projectId: id,
    defaultCrop: DEFAULT_CROP_CONFIG,
    clips: [],
  };
  await writeJsonAtomic(path.join(projDir, "clips.json"), emptyClips);
  return source;
}

export async function getProject(id: string): Promise<ProjectSource | null> {
  const srcFile = resolveDataPath(`projects/${id}/source.json`);
  if (!(await fileExists(srcFile))) return null;
  const raw = JSON.parse(await fs.readFile(srcFile, "utf-8"));
  return ProjectSourceSchema.parse({
    id,
    campaignId: "windah-gtavi-motionklip",
    createdAt: new Date(0).toISOString(),
    defaultCrop: DEFAULT_CROP_CONFIG,
    ...raw,
  });
}

export async function saveProjectSource(source: ProjectSource): Promise<ProjectSource> {
  const parsed = ProjectSourceSchema.parse(source);
  const srcFile = resolveDataPath(`projects/${parsed.id}/source.json`);
  await writeJsonAtomic(srcFile, parsed);
  return parsed;
}

export async function listProjects(): Promise<Array<ProjectSource & { clipCount: number; hasCandidates: boolean }>> {
  await ensureStarterData();
  const dir = resolveDataPath("projects");
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results: Array<ProjectSource & { clipCount: number; hasCandidates: boolean }> = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const proj = await getProject(entry.name);
    if (!proj) continue;
    const clips = await getProjectClips(entry.name);
    const hasCandidates = await fileExists(path.join(dir, entry.name, "candidates.json"));
    results.push({ ...proj, clipCount: clips.clips.length, hasCandidates });
  }
  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteProject(id: string): Promise<void> {
  const dir = resolveDataPath(`projects/${id}`);
  if (await fileExists(dir)) {
    await fs.writeFile(path.join(dir, "live-stop.flag"), "stop", "utf-8").catch(() => undefined);
    const live = await getProjectLiveState(id);
    if (live.status === "running") {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
}

export async function getProjectClips(id: string): Promise<ProjectClipsFile> {
  const clipsFile = resolveDataPath(`projects/${id}/clips.json`);
  if (!(await fileExists(clipsFile))) {
    return { projectId: id, defaultCrop: DEFAULT_CROP_CONFIG, clips: [] };
  }
  const raw = JSON.parse(await fs.readFile(clipsFile, "utf-8"));
  const normalized = {
    ...raw,
    clips: (raw.clips || []).map((c: Record<string, unknown>) => ({
      ...c,
      segmentPath:
        typeof c.segmentPath === "string"
          ? c.segmentPath.replace(/\\/g, "/").replace(/^data\//, "")
          : c.segmentPath,
    })),
  };
  return ProjectClipsFileSchema.parse(normalized);
}

export async function saveProjectClips(id: string, clipsFile: ProjectClipsFile): Promise<ProjectClipsFile> {
  const parsed = ProjectClipsFileSchema.parse(clipsFile);
  const target = resolveDataPath(`projects/${id}/clips.json`);
  await writeJsonAtomic(target, parsed);
  return parsed;
}

export async function saveSingleProjectClip(id: string, clip: ClipPlan): Promise<ProjectClipsFile> {
  const safeClip = ClipPlanSchema.parse({
    ...clip,
    title: clip.title.trim() || "Untitled Clip",
  });
  const current = await getProjectClips(id);
  const exists = current.clips.some((c) => c.id === safeClip.id);
  const nextClips = exists
    ? current.clips.map((c) => (c.id === safeClip.id ? safeClip : c))
    : [...current.clips, safeClip];
  return saveProjectClips(id, {
    ...current,
    projectId: id,
    clips: nextClips,
  });
}

export async function updateProjectCrop(id: string, crop: CropConfig): Promise<ProjectSource> {
  const proj = await getProject(id);
  if (!proj) throw new Error(`Project not found: ${id}`);
  const updated: ProjectSource = { ...proj, defaultCrop: crop };
  await saveProjectSource(updated);

  const clipsFile = await getProjectClips(id);
  clipsFile.defaultCrop = crop;
  clipsFile.clips = clipsFile.clips.map((c) => ({ ...c, crop }));
  await saveProjectClips(id, clipsFile);
  return updated;
}

export async function getProjectLiveState(id: string): Promise<LiveState> {
  const stateFile = resolveDataPath(`projects/${id}/live-state.json`);
  if (!(await fileExists(stateFile))) {
    return { status: "idle", segmentCount: 0, bufferedSec: 0, diskBytes: 0 };
  }
  try {
    const raw = JSON.parse(await fs.readFile(stateFile, "utf-8"));
    const parsed = LiveStateSchema.parse(raw);
    if (parsed.status === "running") {
      const updatedMs = parsed.updatedAt ? Date.parse(parsed.updatedAt) : NaN;
      if (!Number.isFinite(updatedMs) || Date.now() - updatedMs > 20_000) {
        return { ...parsed, status: "stopped" };
      }
    }
    return parsed;
  } catch {
    return { status: "idle", segmentCount: 0, bufferedSec: 0, diskBytes: 0 };
  }
}

export async function getProjectRevision(id: string): Promise<{
  updatedAt: number;
  clipCount: number;
  hasCandidates: boolean;
  segmentIds: string[];
  liveState: LiveState;
}> {
  const projDir = resolveDataPath(`projects/${id}`);
  const clipsPath = path.join(projDir, "clips.json");
  const candPath = path.join(projDir, "candidates.json");
  const segDir = path.join(projDir, "segments");

  let updatedAt = 0;
  for (const p of [clipsPath, candPath, path.join(projDir, "source.json")]) {
    if (await fileExists(p)) {
      const st = await fs.stat(p);
      updatedAt = Math.max(updatedAt, Math.floor(st.mtimeMs));
    }
  }
  const clips = await getProjectClips(id);
  const hasCandidates = await fileExists(candPath);
  let segmentIds: string[] = [];
  if (await fileExists(segDir)) {
    const entries = await fs.readdir(segDir, { withFileTypes: true });
    const dirs = entries.filter((e) => e.isDirectory());
    segmentIds = dirs.map((e) => e.name).sort();
    for (const d of dirs) {
      const manifestPath = path.join(segDir, d.name, "manifest.json");
      if (await fileExists(manifestPath)) {
        const st = await fs.stat(manifestPath);
        updatedAt = Math.max(updatedAt, Math.floor(st.mtimeMs));
      }
    }
  }
  const liveState = await getProjectLiveState(id);
  return {
    updatedAt,
    clipCount: clips.clips.length,
    hasCandidates,
    segmentIds,
    liveState,
  };
}

export async function listAssetsByCategory(category: "memes" | "sfx" | "bgm"): Promise<
  Array<{ name: string; relativePath: string; sizeBytes: number }>
> {
  await ensureStarterData();
  const dir = resolveDataPath(`assets/${category}`);
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const items: Array<{ name: string; relativePath: string; sizeBytes: number }> = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const full = path.join(dir, entry.name);
    const st = await fs.stat(full);
    items.push({
      name: entry.name,
      relativePath: toDataRelativePath(full),
      sizeBytes: st.size,
    });
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}
