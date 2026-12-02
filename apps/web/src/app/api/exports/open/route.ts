import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { resolveDataPath } from "../../../../lib/paths";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => ({}));
    const projectId = String(body.projectId || "");
    const targetDir = projectId
      ? resolveDataPath(`projects/${projectId}/exports`)
      : resolveDataPath("projects");
    await fs.mkdir(targetDir, { recursive: true });

    if (process.platform === "win32") {
      const child = spawn("explorer.exe", [targetDir], {
        detached: true,
        stdio: "ignore",
      });
      child.unref();
    }
    return NextResponse.json({ opened: true, path: targetDir });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not open exports folder" },
      { status: 400 }
    );
  }
}
