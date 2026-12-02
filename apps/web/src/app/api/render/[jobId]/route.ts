import { NextResponse } from "next/server";
import { getRenderQueue } from "../../../../lib/render-queue";

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> }
): Promise<Response> {
  const { jobId } = await context.params;
  const job = getRenderQueue().getJob(jobId);
  if (!job) {
    return NextResponse.json({ error: "Render job not found" }, { status: 404 });
  }
  return NextResponse.json({ job });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ jobId: string }> }
): Promise<Response> {
  const { jobId } = await context.params;
  const cancelled = getRenderQueue().cancelJob(jobId);
  return NextResponse.json({ cancelled });
}
