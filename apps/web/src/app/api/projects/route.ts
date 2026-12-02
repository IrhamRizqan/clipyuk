import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataPath } from "../../../lib/paths";
import { ProjectTypeSchema } from "../../../lib/schemas";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  saveProjectSource,
  writeJsonAtomic,
} from "../../../lib/store";
import { runWorkerCommand, startDetachedLiveWorker } from "../../../lib/worker-client";

export async function GET(): Promise<Response> {
  const projects = await listProjects();
  return NextResponse.json({ projects });
}

export async function POST(request: Request): Promise<Response> {
  let createdProjectId: string | null = null;
  try {
    const contentType = request.headers.get("content-type") || "";
    let title = "";
    let typeRaw = "";
    let campaignId = "windah-gtavi-motionklip";
    let sourceUrl = "";
    let localPath = "";
    let uploadedFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      title = String(formData.get("title") || "");
      typeRaw = String(formData.get("type") || "local-file");
      campaignId = String(formData.get("campaignId") || "windah-gtavi-motionklip");
      sourceUrl = String(formData.get("sourceUrl") || "");
      localPath = String(formData.get("localPath") || "");
      const fileField = formData.get("file");
      if (fileField instanceof File) uploadedFile = fileField;
    } else {
      const body = await request.json();
      title = String(body.title || "");
      typeRaw = String(body.type || "youtube-vod");
      campaignId = String(body.campaignId || "windah-gtavi-motionklip");
      sourceUrl = String(body.sourceUrl || "");
      localPath = String(body.localPath || "");
    }

    const type = ProjectTypeSchema.parse(typeRaw);
    if (type !== "local-file" && !sourceUrl.trim()) {
      return NextResponse.json({ error: "Source YouTube URL is required" }, { status: 400 });
    }
    if (type === "local-file" && !uploadedFile && !localPath.trim()) {
      return NextResponse.json(
        { error: "Provide a local video file or localPath" },
        { status: 400 }
      );
    }

    const initialTitle =
      title.trim() ||
      uploadedFile?.name.replace(/\.[^.]+$/, "") ||
      (localPath ? path.basename(localPath, path.extname(localPath)) : "") ||
      "New ClipYuk Project";

    const proj = await createProject({
      title: initialTitle,
      type,
      campaignId,
      sourceUrl: sourceUrl || undefined,
      localPath: localPath || undefined,
    });
    createdProjectId = proj.id;
    const projDir = resolveDataPath(`projects/${proj.id}`);

    if (type === "youtube-vod") {
      await runWorkerCommand(["scan-vod", "--url", sourceUrl.trim(), "--project-dir", projDir]);
      const scannedRaw = JSON.parse(
        await fs.readFile(path.join(projDir, "source.json"), "utf-8")
      );
      const merged = await saveProjectSource({
        ...proj,
        ...scannedRaw,
        id: proj.id,
        campaignId,
        createdAt: proj.createdAt,
        title: title.trim() || scannedRaw.title || proj.title,
      });
      return NextResponse.json({ project: merged }, { status: 201 });
    }

    if (type === "youtube-live") {
      startDetachedLiveWorker(proj.id, sourceUrl.trim(), projDir);
      return NextResponse.json({ project: proj }, { status: 201 });
    }

    let effectiveLocalPath = localPath.trim();
    if (uploadedFile) {
      const safeName = path
        .basename(uploadedFile.name)
        .replace(/[^a-zA-Z0-9._-]+/g, "_")
        .slice(0, 80);
      const storedPath = path.join(projDir, `source_${safeName}`);
      await fs.writeFile(storedPath, Buffer.from(await uploadedFile.arrayBuffer()));
      effectiveLocalPath = storedPath;
    }

    await runWorkerCommand([
      "probe-local",
      "--video",
      effectiveLocalPath,
      "--project-dir",
      projDir,
    ]);
    const probedRaw = JSON.parse(await fs.readFile(path.join(projDir, "source.json"), "utf-8"));
    const merged = await saveProjectSource({
      ...proj,
      ...probedRaw,
      id: proj.id,
      campaignId,
      createdAt: proj.createdAt,
      title: title.trim() || probedRaw.title || proj.title,
    });

    if (merged.needsTimeRange) {
      const peaksFile = path.join(projDir, "loudness-peaks.json");
      await runWorkerCommand([
        "loudness-peaks",
        "--video",
        effectiveLocalPath,
        "--output",
        peaksFile,
      ]);
    } else {
      // Prepare full short local video asynchronously so POST responds immediately without HTTP timeout
      await writeJsonAtomic(path.join(projDir, "candidates.json"), {
        candidates: [
          {
            id: "seg-1",
            startSec: 0,
            endSec: Math.max(1, merged.durationSec),
            reason: "Full short local video",
          },
        ],
      });
      void runWorkerCommand([
        "fetch-segments",
        "--project-dir",
        projDir,
        "--padding",
        "0",
      ]).catch(() => {});
    }

    const updated = await getProject(proj.id);
    return NextResponse.json({ project: updated }, { status: 201 });
  } catch (err) {
    if (createdProjectId) {
      await deleteProject(createdProjectId).catch(() => {});
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create project" },
      { status: 400 }
    );
  }
}
