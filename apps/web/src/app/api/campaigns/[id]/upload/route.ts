import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataPath, toDataRelativePath } from "../../../../../lib/paths";
import { getCampaign, saveCampaign } from "../../../../../lib/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const { id } = await context.params;
    const campaign = await getCampaign(id);
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const role = String(formData.get("role") || "bonus");
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File field is required" }, { status: 400 });
    }

    const safeFileName = path
      .basename(file.name)
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .slice(0, 80);
    const targetAbs = resolveDataPath(`campaigns/${id}/assets/${safeFileName}`);
    await fs.mkdir(path.dirname(targetAbs), { recursive: true });
    const bytes = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(targetAbs, bytes);

    const relPath = toDataRelativePath(targetAbs);
    if (role === "watermark") {
      campaign.watermark.assetPath = relPath;
    } else if (role === "outro") {
      campaign.outro.assetPath = relPath;
    } else if (!campaign.bonusAssets.includes(relPath)) {
      campaign.bonusAssets.push(relPath);
    }

    const saved = await saveCampaign(campaign);
    return NextResponse.json({ campaign: saved, assetPath: relPath });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}
