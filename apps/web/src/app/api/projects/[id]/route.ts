import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataPath, toDataRelativePath } from "../../../../lib/paths";
import { CropConfigSchema } from "../../../../lib/schemas";
import {
  deleteProject,
  getCampaign,
  getProject,
  getProjectClips,
  getProjectLiveState,
  saveProjectSource,
  updateProjectCrop,
} from "../../../../lib/store";

async function readOptionalJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await context.params;
  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  const projDir = resolveDataPath(`projects/${id}`);
  const [campaign, clipsFile, candidatesDoc, peaksDoc, heatmapDoc, liveState] = await Promise.all([
    getCampaign(project.campaignId),
    getProjectClips(id),
    readOptionalJson(path.join(projDir, "candidates.json"), { candidates: [] }),
    readOptionalJson(path.join(projDir, "loudness-peaks.json"), { peaks: [] }),
    readOptionalJson(path.join(projDir, "heatmap.json"), { points: [] }),
    getProjectLiveState(id),
  ]);

  const segsRoot = path.join(projDir, "segments");
  const segmentManifests: Array<Record<string, unknown>> = [];
  try {
    const entries = await fs.readdir(segsRoot, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const segPath = path.join(segsRoot, entry.name);
      const clipAbs = path.join(segPath, "clip.mp4");
      const sheetAbs = path.join(segPath, "contact-sheet.jpg");
      const manifest = await readOptionalJson<Record<string, unknown>>(
        path.join(segPath, "manifest.json"),
        { id: entry.name }
      );
      segmentManifests.push({
        ...manifest,
        id: entry.name,
        clipRelPath: toDataRelativePath(clipAbs),
        contactSheetRelPath: toDataRelativePath(sheetAbs),
      });
    }
  } catch {
    // no segments yet
  }

  return NextResponse.json({
    project,
    campaign,
    clipsFile,
    candidates: candidatesDoc.candidates || [],
    loudnessPeaks: peaksDoc.peaks || [],
    heatmapPoints: heatmapDoc.points || [],
    segmentManifests,
    liveState,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const { id } = await context.params;
    const project = await getProject(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const body = await request.json();

    if (body.defaultCrop) {
      const crop = CropConfigSchema.parse(body.defaultCrop);
      const updated = await updateProjectCrop(id, crop);
      return NextResponse.json({ project: updated });
    }

    const updated = await saveProjectSource({
      ...project,
      ...(body.title ? { title: String(body.title) } : {}),
      ...(body.campaignId ? { campaignId: String(body.campaignId) } : {}),
    });
    return NextResponse.json({ project: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update project" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await context.params;
  await deleteProject(id);
  return NextResponse.json({ deleted: true });
}
