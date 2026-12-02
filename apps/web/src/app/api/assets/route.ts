import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataPath, toDataRelativePath } from "../../../lib/paths";
import { listAssetsByCategory } from "../../../lib/store";

const VALID_CATEGORIES = new Set(["memes", "sfx", "bgm"]);

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const cat = url.searchParams.get("category");
  if (cat && VALID_CATEGORIES.has(cat)) {
    const assets = await listAssetsByCategory(cat as "memes" | "sfx" | "bgm");
    return NextResponse.json({ assets });
  }
  const [memes, sfx, bgm] = await Promise.all([
    listAssetsByCategory("memes"),
    listAssetsByCategory("sfx"),
    listAssetsByCategory("bgm"),
  ]);
  return NextResponse.json({ memes, sfx, bgm });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const formData = await request.formData();
    const category = String(formData.get("category") || "memes");
    if (!VALID_CATEGORIES.has(category)) {
      return NextResponse.json({ error: "Invalid asset category" }, { status: 400 });
    }
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File field is required" }, { status: 400 });
    }

    const safeName = path
      .basename(file.name)
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .slice(0, 80);
    const targetAbs = resolveDataPath(`assets/${category}/${safeName}`);
    await fs.mkdir(path.dirname(targetAbs), { recursive: true });
    await fs.writeFile(targetAbs, Buffer.from(await file.arrayBuffer()));

    return NextResponse.json(
      {
        asset: {
          name: safeName,
          relativePath: toDataRelativePath(targetAbs),
          sizeBytes: file.size,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Asset upload failed" },
      { status: 400 }
    );
  }
}
