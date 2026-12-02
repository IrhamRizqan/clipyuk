import { NextResponse } from "next/server";
import { getProjectRevision } from "../../../../../lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const { id } = await context.params;
    const rev = await getProjectRevision(id);
    return NextResponse.json(rev);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Watch error" },
      { status: 404 }
    );
  }
}
