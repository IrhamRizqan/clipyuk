import { NextResponse } from "next/server";
import { ClipPlanSchema, ProjectClipsFileSchema } from "../../../../../lib/schemas";
import {
  getProjectClips,
  saveProjectClips,
  saveSingleProjectClip,
} from "../../../../../lib/store";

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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const clip = ClipPlanSchema.parse({
      ...body.clip,
      title: String(body.clip?.title || "").trim() || "Untitled Clip",
    });
    const saved = await saveSingleProjectClip(id, clip);
    return NextResponse.json(saved);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid clip patch payload" },
      { status: 400 }
    );
  }
}
