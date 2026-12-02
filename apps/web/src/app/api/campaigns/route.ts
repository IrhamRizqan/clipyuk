import { NextResponse } from "next/server";
import { CampaignPresetSchema } from "../../../lib/schemas";
import { listCampaigns, saveCampaign } from "../../../lib/store";

export async function GET(): Promise<Response> {
  const campaigns = await listCampaigns();
  return NextResponse.json({ campaigns });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const slug = String(body.id || body.name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!slug) {
      return NextResponse.json({ error: "Campaign name or id is required" }, { status: 400 });
    }
    const parsed = CampaignPresetSchema.parse({ ...body, id: slug });
    const saved = await saveCampaign(parsed);
    return NextResponse.json({ campaign: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid campaign payload" },
      { status: 400 }
    );
  }
}
