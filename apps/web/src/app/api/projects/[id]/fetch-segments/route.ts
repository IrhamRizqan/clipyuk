import crypto from "node:crypto";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataPath } from "../../../../../lib/paths";
import { getProject, writeJsonAtomic } from "../../../../../lib/store";
import { runWorkerCommand } from "../../../../../lib/worker-client";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const { id } = await context.params;
    const project = await getProject(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const projDir = resolveDataPath(`projects/${id}`);
    const body = await request.json().catch(() => ({}));

    // Optional manual time-range slice (used for >20m local files or VOD fallback)
    if (typeof body.startSec === "number" && typeof body.endSec === "number") {
      const segId = `range-${crypto.randomBytes(2).toString("hex")}`;
      await writeJsonAtomic(path.join(projDir, "candidates.json"), {
        candidates: [
          {
            id: segId,
            startSec: Math.max(0, body.startSec),
            endSec: Math.max(body.startSec + 1, body.endSec),
            reason: String(body.reason || "Selected time range"),
          },
        ],
      });
    }

    const padding = typeof body.paddingSec === "number" ? body.paddingSec : 5;
    const { stdout } = await runWorkerCommand([
      "fetch-segments",
      "--project-dir",
      projDir,
      "--padding",
      String(padding),
    ]);
    const lines = stdout.trim().split(/\r?\n/);
    const parsed = JSON.parse(lines[lines.length - 1]);
    return NextResponse.json(parsed);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch segments" },
      { status: 500 }
    );
  }
}
