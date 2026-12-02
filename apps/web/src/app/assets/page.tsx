"use client";

import React, { useCallback, useEffect, useState } from "react";

type AssetCategory = "memes" | "sfx" | "bgm";
interface AssetItem {
  name: string;
  relativePath: string;
  sizeBytes: number;
}

export default function AssetsPage() {
  const [category, setCategory] = useState<AssetCategory>("memes");
  const [items, setItems] = useState<AssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/assets?category=${category}`);
      if (!res.ok) throw new Error("Gagal membaca folder pustaka aset.");
      const data = await res.json();
      setItems(data.assets || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kesalahan memuat aset.");
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.set("category", category);
        fd.set("file", file);
        const res = await fetch("/api/assets", { method: "POST", body: fd });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Gagal mengunggah aset.");
        }
      }
      await loadAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunggah file.");
    } finally {
      setUploading(false);
    }
  }

  const acceptMap: Record<AssetCategory, string> = {
    memes: "image/png,image/jpeg,image/webp,image/gif",
    sfx: "audio/wav,audio/mpeg",
    bgm: "audio/mpeg,audio/wav",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold sm:text-2xl">Pustaka Meme, Grafik & Audio</h1>
          <p className="mt-1 text-sm text-[#A2ACBD]">
            Simpan foto meme (PNG/JPG/GIF), chart StreamCharts, efek suara SFX, dan musik BGM untuk
            dipasang cepat di Studio Editor.
          </p>
        </div>

        <div>
          <label
            htmlFor="asset-upload-input"
            className="inline-flex min-h-11 items-center rounded-[6px] bg-[#C8F542] px-4 text-xs font-extrabold text-[#0B0D11]"
          >
            {uploading ? "Mengunggah..." : `Unggah ke ${category.toUpperCase()}`}
          </label>
          <input
            id="asset-upload-input"
            type="file"
            multiple
            accept={acceptMap[category]}
            onChange={(e) => void handleUpload(e.target.files)}
            className="sr-only"
          />
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Kategori Pustaka Aset"
        className="flex flex-wrap gap-2 border-b border-[#262D3D] pb-3"
      >
        {(
          [
            { id: "memes", label: "Meme & Grafik (PNG/JPG/GIF)" },
            { id: "sfx", label: "Efek Suara (SFX)" },
            { id: "bgm", label: "Musik Latar (BGM)" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={category === tab.id}
            onClick={() => setCategory(tab.id)}
            className={`min-h-11 rounded-[6px] px-4 text-xs font-bold ${
              category === tab.id
                ? "bg-[#1B202D] text-[#C8F542] ring-1 ring-[#C8F542]/50"
                : "text-[#A2ACBD] hover:bg-[#131720] hover:text-[#F3F5F9]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-[6px] border border-[#EF4444]/50 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
          Memuat daftar file dari data/assets/{category}...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
          Folder data/assets/{category} masih kosong. Klik tombol Unggah di kanan atas untuk
          menambahkan file pertamamu.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => {
            const mediaUrl = `/api/media/${item.relativePath
              .split("/")
              .map(encodeURIComponent)
              .join("/")}`;
            return (
              <div
                key={item.relativePath}
                className="flex flex-col justify-between rounded-[10px] border border-[#262D3D] bg-[#131720] p-4"
              >
                {category === "memes" ? (
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded bg-[#0B0D11] p-2">
                    <img
                      src={mediaUrl}
                      alt={item.name}
                      width={240}
                      height={240}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <audio src={mediaUrl} controls preload="none" className="w-full" />
                )}

                <div className="mt-3">
                  <p className="truncate text-xs font-bold text-[#F3F5F9]">{item.name}</p>
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-[#A2ACBD]">
                    {(item.sizeBytes / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
