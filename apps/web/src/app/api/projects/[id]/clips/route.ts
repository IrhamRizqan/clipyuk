import { NextResponse } from "next/server";
import { ProjectClipsFileSchema } from "../../../../../lib/schemas";
import { getProjectClips, saveProjectClips } from "../../../../../lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await context.params;
  const clipsFile = await getProjectClips(id);
  return NextResponse.json(clipsFile);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ProjectClipsFileSchema.parse({ ...body, projectId: id });
    const saved = await saveProjectClips(id, parsed);
    return NextResponse.json(saved);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid clips payload" },
      { status: 400 }
    );
  }
}
