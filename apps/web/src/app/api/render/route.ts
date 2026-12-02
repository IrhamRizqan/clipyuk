import { NextResponse } from "next/server";
import { getRenderQueue } from "../../../lib/render-queue";
import { getProjectClips } from "../../../lib/store";

export async function GET(): Promise<Response> {
  return NextResponse.json({ jobs: getRenderQueue().listJobs() });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const projectId = String(body.projectId || "");
    const clipIds: string[] = Array.isArray(body.clipIds) ? body.clipIds.map(String) : [];
    if (!projectId || clipIds.length === 0) {
      return NextResponse.json(
        { error: "projectId and non-empty clipIds[] are required" },
        { status: 400 }
      );
    }

    const clipsFile = await getProjectClips(projectId);
    const queue = getRenderQueue();
    const created = clipIds.map((clipId) => {
      const found = clipsFile.clips.find((c) => c.id === clipId);
      return queue.enqueue(projectId, clipId, found?.title || clipId);
    });
    return NextResponse.json({ jobs: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to enqueue render" },
      { status: 400 }
    );
  }
}
