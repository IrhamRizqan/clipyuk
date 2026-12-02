import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getDataRoot, getRepoRoot, resolveDataPath, toDataRelativePath } from "./paths";
import type { CampaignPreset, ClipPlan, RenderJob } from "./schemas";
import { getCampaign, getProject, getProjectClips, saveProjectClips } from "./store";
import { buildWorkerEnv, runWorkerCommand } from "./worker-client";

export interface LoadedJobContext {
  projectId: string;
  clip: ClipPlan;
  campaign: CampaignPreset | null;
  outroAbsPath: string | null;
  tempMainAbsPath: string;
  finalExportAbsPath: string;
  finalExportRelPath: string;
}

export interface RenderQueueDeps {
  loadJobContext: (projectId: string, clipId: string) => Promise<LoadedJobContext>;
  runRemotion: (
    ctx: LoadedJobContext,
    signal: AbortSignal,
    onProgress: (p: number) => void
  ) => Promise<void>;
  runOutroConcat: (
    mainAbsPath: string,
    outroAbsPath: string,
    outputAbsPath: string,
    signal: AbortSignal
  ) => Promise<void>;
  markClipRendered: (projectId: string, clipId: string, outputRelPath: string) => Promise<void>;
  cleanupTempFile: (filePath: string) => Promise<void>;
}

async function defaultLoadJobContext(projectId: string, clipId: string): Promise<LoadedJobContext> {
  const proj = await getProject(projectId);
  if (!proj) throw new Error(`Project not found: ${projectId}`);
  const clipsFile = await getProjectClips(projectId);
  const clip = clipsFile.clips.find((c) => c.id === clipId);
  if (!clip) throw new Error(`Clip not found: ${clipId}`);

  const campaign = await getCampaign(proj.campaignId);
  let outroAbsPath: string | null = null;
  if (
    clip.includeOutro !== false &&
    campaign?.outro.assetPath &&
    campaign.outro.assetPath.trim().length > 0
  ) {
    const candidate = resolveDataPath(campaign.outro.assetPath);
    if (fs.existsSync(candidate)) {
      outroAbsPath = candidate;
    }
  }

  const safeClipId = clip.id.replace(/[^a-zA-Z0-9_-]+/g, "_") || "clip";
  const slug = clip.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  const fileName = `${safeClipId}_${slug || "clip"}.mp4`;
  const finalExportAbsPath = resolveDataPath(`projects/${projectId}/exports/${fileName}`);
  const tempMainAbsPath = resolveDataPath(`projects/${projectId}/exports/.tmp_${safeClipId}.mp4`);

  return {
    projectId,
    clip,
    campaign,
    outroAbsPath,
    tempMainAbsPath,
    finalExportAbsPath,
    finalExportRelPath: toDataRelativePath(finalExportAbsPath),
  };
}

async function defaultRunRemotion(
  ctx: LoadedJobContext,
  signal: AbortSignal,
  onProgress: (p: number) => void
): Promise<void> {
  const repoRoot = getRepoRoot();
  const scriptPath = path.join(repoRoot, "apps", "web", "scripts", "render-clip.mjs");
  const propsFile = path.join(
    os.tmpdir(),
    `clipyuk-props-${ctx.clip.id}-${crypto.randomBytes(4).toString("hex")}.json`
  );
  const targetPath = ctx.outroAbsPath ? ctx.tempMainAbsPath : ctx.finalExportAbsPath;

  await fsp.writeFile(
    propsFile,
    JSON.stringify({ clip: ctx.clip, campaign: ctx.campaign }, null, 2),
    "utf-8"
  );

  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          scriptPath,
          "--props",
          propsFile,
          "--output",
          targetPath,
          "--data-dir",
          getDataRoot(),
          "--concurrency",
          "2",
        ],
        {
          cwd: path.join(repoRoot, "apps", "web"),
          env: buildWorkerEnv(),
          signal,
          windowsHide: true,
        }
      );

      let stderr = "";
      let lineBuf = "";

      child.stdout?.on("data", (chunk: Buffer) => {
        lineBuf += chunk.toString("utf-8");
        const lines = lineBuf.split(/\r?\n/);
        lineBuf = lines.pop() || "";
        for (const ln of lines) {
          const trimmed = ln.trim();
          if (!trimmed.startsWith("{")) continue;
          try {
            const msg = JSON.parse(trimmed) as { progress?: number };
            if (typeof msg.progress === "number") {
              onProgress(msg.progress);
            }
          } catch {
            // ignore non-JSON log lines
          }
        }
      });

      child.stderr?.on("data", (chunk: Buffer) => {
        stderr += chunk.toString("utf-8");
      });

      child.on("error", (err) => reject(err));
      child.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Remotion render failed (${code}): ${stderr.slice(-600)}`));
      });
    });
  } finally {
    await fsp.rm(propsFile, { force: true });
  }
}

async function defaultRunOutroConcat(
  mainAbsPath: string,
  outroAbsPath: string,
  outputAbsPath: string,
  signal: AbortSignal
): Promise<void> {
  await runWorkerCommand(
    ["concat-outro", "--main", mainAbsPath, "--outro", outroAbsPath, "--output", outputAbsPath],
    signal
  );
}

async function defaultMarkClipRendered(
  projectId: string,
  clipId: string,
  outputRelPath: string
): Promise<void> {
  const clipsFile = await getProjectClips(projectId);
  clipsFile.clips = clipsFile.clips.map((c) =>
    c.id === clipId ? { ...c, status: "rendered", outputPath: outputRelPath } : c
  );
  await saveProjectClips(projectId, clipsFile);
}

async function defaultCleanupTempFile(filePath: string): Promise<void> {
  await fsp.rm(filePath, { force: true });
}

export class RenderQueue {
  private jobs = new Map<string, RenderJob>();
  private pendingIds: string[] = [];
  private activeJobId: string | null = null;
  private activeAbort: AbortController | null = null;
  private processing = false;
  private idleResolvers: Array<() => void> = [];
  private deps: RenderQueueDeps;

  constructor(deps?: Partial<RenderQueueDeps>) {
    this.deps = {
      loadJobContext: deps?.loadJobContext || defaultLoadJobContext,
      runRemotion: deps?.runRemotion || defaultRunRemotion,
      runOutroConcat: deps?.runOutroConcat || defaultRunOutroConcat,
      markClipRendered: deps?.markClipRendered || defaultMarkClipRendered,
      cleanupTempFile: deps?.cleanupTempFile || defaultCleanupTempFile,
    };
  }

  enqueue(projectId: string, clipId: string, clipTitle = clipId): RenderJob {
    const now = new Date().toISOString();
    const job: RenderJob = {
      id: `job-${crypto.randomBytes(4).toString("hex")}`,
      projectId,
      clipId,
      clipTitle,
      status: "queued",
      progress: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.jobs.set(job.id, job);
    this.pendingIds.push(job.id);
    void this.pump();
    return job;
  }

  listJobs(): RenderJob[] {
    return Array.from(this.jobs.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  getJob(jobId: string): RenderJob | undefined {
    return this.jobs.get(jobId);
  }

  cancelJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    if (job.status === "queued") {
      this.pendingIds = this.pendingIds.filter((id) => id !== jobId);
      job.status = "cancelled";
      job.updatedAt = new Date().toISOString();
      return true;
    }

    if (this.activeJobId === jobId && this.activeAbort) {
      job.status = "cancelled";
      job.updatedAt = new Date().toISOString();
      this.activeAbort.abort();
      return true;
    }

    return false;
  }

  waitForIdle(): Promise<void> {
    if (!this.processing && this.pendingIds.length === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.idleResolvers.push(resolve);
    });
  }

  private async pump(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    try {
      while (this.pendingIds.length > 0) {
        const nextId = this.pendingIds.shift()!;
        const job = this.jobs.get(nextId);
        if (!job || job.status !== "queued") continue;

        this.activeJobId = job.id;
        this.activeAbort = new AbortController();
        job.status = "rendering";
        job.progress = 0.02;
        job.updatedAt = new Date().toISOString();

        let loadedCtx: LoadedJobContext | null = null;
        try {
          const ctx = await this.deps.loadJobContext(job.projectId, job.clipId);
          loadedCtx = ctx;
          job.clipTitle = ctx.clip.title;

          await this.deps.runRemotion(ctx, this.activeAbort.signal, (p) => {
            if (job.status === "cancelled") return;
            const weight = ctx.outroAbsPath ? 0.88 : 0.99;
            job.progress = Number(Math.min(weight, p * weight).toFixed(3));
            job.updatedAt = new Date().toISOString();
          });

          if (this.activeAbort.signal.aborted) {
            job.status = "cancelled";
            continue;
          }

          if (ctx.outroAbsPath) {
            job.status = "concat-outro";
            job.progress = 0.91;
            job.updatedAt = new Date().toISOString();
            await this.deps.runOutroConcat(
              ctx.tempMainAbsPath,
              ctx.outroAbsPath,
              ctx.finalExportAbsPath,
              this.activeAbort.signal
            );
          }

          await this.deps.markClipRendered(
            job.projectId,
            job.clipId,
            ctx.finalExportRelPath
          );
          job.status = "done";
          job.progress = 1;
          job.outputPath = ctx.finalExportRelPath;
          job.updatedAt = new Date().toISOString();
        } catch (err) {
          if (job.status !== "cancelled") {
            job.status = "failed";
            job.error = err instanceof Error ? err.message : String(err);
            job.updatedAt = new Date().toISOString();
          }
        } finally {
          if (loadedCtx?.outroAbsPath) {
            await this.deps.cleanupTempFile(loadedCtx.tempMainAbsPath).catch(() => {});
          }
          this.activeJobId = null;
          this.activeAbort = null;
        }
      }
    } finally {
      this.processing = false;
      const resolvers = this.idleResolvers.splice(0, this.idleResolvers.length);
      for (const r of resolvers) r();
    }
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __clipyukRenderQueue: RenderQueue | undefined;
}

export function getRenderQueue(): RenderQueue {
  if (!globalThis.__clipyukRenderQueue) {
    globalThis.__clipyukRenderQueue = new RenderQueue();
  }
  return globalThis.__clipyukRenderQueue;
}
