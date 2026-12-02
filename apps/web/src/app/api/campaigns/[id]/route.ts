import { NextResponse } from "next/server";
import { CampaignPresetSchema } from "../../../../lib/schemas";
import { deleteCampaign, getCampaign, saveCampaign } from "../../../../lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await context.params;
  const campaign = await getCampaign(id);
  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }
  return NextResponse.json({ campaign });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = CampaignPresetSchema.parse({ ...body, id });
    const saved = await saveCampaign(parsed);
    return NextResponse.json({ campaign: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid campaign update" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await context.params;
  await deleteCampaign(id);
  return NextResponse.json({ deleted: true });
}
