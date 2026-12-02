import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { resolveDataPath } from "../../../lib/paths";
import { getProject, getProjectLiveState } from "../../../lib/store";
import { runWorkerCommand, startDetachedLiveWorker } from "../../../lib/worker-client";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const projectId = String(body.projectId || "");
    const action = String(body.action || "");
    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    const proj = await getProject(projectId);
    if (!proj) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const projDir = resolveDataPath(`projects/${projectId}`);

    if (action === "start") {
      const url = String(body.url || proj.sourceUrl || "");
      if (!url) {
        return NextResponse.json({ error: "Live YouTube URL is required" }, { status: 400 });
      }
      startDetachedLiveWorker(projectId, url, projDir);
      return NextResponse.json({ started: true, liveState: await getProjectLiveState(projectId) });
    }

    if (action === "clip") {
      const seconds = Number(body.seconds || 60);
      const note = String(body.note || "");
      const clipId = `live-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`;
      const { stdout } = await runWorkerCommand([
        "live-clip",
        "--project-dir",
        projDir,
        "--seconds",
        String(seconds),
        "--clip-id",
        clipId,
        "--note",
        note,
      ]);
      const lines = stdout.trim().split(/\r?\n/);
      const manifest = JSON.parse(lines[lines.length - 1]);
      return NextResponse.json({ clipId, manifest });
    }

    if (action === "stop") {
      await runWorkerCommand(["live-stop", "--project-dir", projDir]);
      return NextResponse.json({ stopped: true });
    }

    return NextResponse.json({ error: `Unknown live action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Live operation failed" },
      { status: 500 }
    );
  }
}
