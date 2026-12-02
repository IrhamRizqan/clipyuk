"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { CampaignPreset, ClipLayout, WatermarkAnchor } from "../../lib/schemas";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignPreset[]>([]);
  const [selectedId, setSelectedId] = useState<string>("windah-gtavi-motionklip");
  const [draft, setDraft] = useState<CampaignPreset | null>(null);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/campaigns");
      if (!res.ok) throw new Error("Gagal memuat daftar campaign.");
      const data = await res.json();
      const list: CampaignPreset[] = data.campaigns || [];
      setCampaigns(list);
      const current = list.find((c) => c.id === selectedId) || list[0] || null;
      setDraft(current);
      if (current) setSelectedId(current.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kesalahan memuat campaign.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void fetchCampaigns();
  }, [fetchCampaigns]);

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setStatusMsg("");
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName.trim(),
        defaultLayout: "meme-letterbox",
        watermark: {
          assetPath: "",
          anchor: "frame-bottom-center",
          offsetX: 0,
          offsetY: 0,
          scale: 0.48,
          opacity: 0.95,
        },
        outro: { assetPath: "", cleanConcat: true },
        hashtags: [],
        rules: [],
        bonusAssets: [],
      }),
    });
    const data = await res.json();
    if (res.ok && data.campaign) {
      setNewName("");
      setSelectedId(data.campaign.id);
      await fetchCampaigns();
    }
  }

  async function handleSaveDraft() {
    if (!draft) return;
    setStatusMsg("");
    const res = await fetch(`/api/campaigns/${encodeURIComponent(draft.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    if (res.ok) {
      setStatusMsg("Pengaturan campaign berhasil disimpan.");
      await fetchCampaigns();
    } else {
      setError("Gagal menyimpan pengaturan campaign.");
    }
  }

  async function handleUploadAsset(role: "watermark" | "outro" | "bonus", file: File) {
    if (!draft) return;
    setStatusMsg("Mengunggah file...");
    const fd = new FormData();
    fd.set("role", role);
    fd.set("file", file);
    const res = await fetch(`/api/campaigns/${encodeURIComponent(draft.id)}/upload`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (res.ok && data.campaign) {
      setDraft(data.campaign);
      setStatusMsg(`File ${role} berhasil diunggah.`);
      await fetchCampaigns();
    } else {
      setError(data.error || "Gagal mengunggah aset campaign.");
    }
  }

  if (loading) {
    return (
      <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
        Memuat konfigurasi Campaign Preset...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold sm:text-2xl">Campaign Preset & Aturan Payout</h1>
          <p className="mt-1 text-sm text-[#A2ACBD]">
            Simpan watermark wajib, video outro 3 detik clean, urutan hashtag wajib, dan rules per
            campaign.
          </p>
        </div>

        <form onSubmit={handleCreateCampaign} className="flex items-center gap-2">
          <label htmlFor="new-campaign-name" className="sr-only">
            Nama Campaign Baru
          </label>
          <input
            id="new-campaign-name"
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nama campaign baru..."
            className="min-h-11 rounded-[6px] border border-[#262D3D] bg-[#131720] px-3 text-sm"
          />
          <button
            type="submit"
            className="min-h-11 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-4 text-xs font-bold hover:border-[#C8F542]"
          >
            Tambah Campaign
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-[6px] border border-[#EF4444]/50 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {campaigns.length === 0 || !draft ? (
        <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
          Belum ada campaign. Buat campaign baru melalui kolom di kanan atas.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className="space-y-2 rounded-[10px] border border-[#262D3D] bg-[#131720] p-3">
            {campaigns.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedId(c.id);
                  setDraft(c);
                  setStatusMsg("");
                }}
                className={`flex min-h-11 w-full items-center justify-between rounded-[6px] px-3 py-2 text-left text-sm font-semibold ${
                  c.id === draft.id
                    ? "bg-[#C8F542] text-[#0B0D11]"
                    : "text-[#F3F5F9] hover:bg-[#1B202D]"
                }`}
              >
                <span className="truncate">{c.name}</span>
              </button>
            ))}
          </div>

          <div className="space-y-6 rounded-[10px] border border-[#262D3D] bg-[#131720] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262D3D] pb-4">
              <div>
                <h2 className="text-lg font-bold">{draft.name}</h2>
                <p className="font-mono-tabular text-xs text-[#A2ACBD]">ID: {draft.id}</p>
              </div>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="min-h-11 rounded-[6px] bg-[#C8F542] px-5 text-xs font-extrabold text-[#0B0D11]"
              >
                Simpan Perubahan Campaign
              </button>
            </div>

            {statusMsg && (
              <p className="rounded-[6px] border border-[#C8F542]/40 bg-[#C8F542]/10 px-3 py-2 text-xs text-[#C8F542]">
                {statusMsg}
              </p>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-4">
                <h3 className="text-sm font-bold">1. Watermark Wajib (PNG/WebP)</h3>
                <p className="mt-1 font-mono-tabular text-xs text-[#A2ACBD]">
                  {draft.watermark.assetPath || "Belum diunggah (ambil dari Google Drive campaign)"}
                </p>
                <label
                  htmlFor="wm-upload"
                  className="mt-3 inline-flex min-h-10 items-center rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3 text-xs font-semibold hover:border-[#C8F542]"
                >
                  Pilih File Watermark
                </label>
                <input
                  id="wm-upload"
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadAsset("watermark", f);
                  }}
                  className="sr-only"
                />

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wm-anchor" className="block text-xs text-[#A2ACBD]">
                      Posisi Jangkar
                    </label>
                    <select
                      id="wm-anchor"
                      value={draft.watermark.anchor}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          watermark: {
                            ...draft.watermark,
                            anchor: e.target.value as WatermarkAnchor,
                          },
                        })
                      }
                      className="mt-1 min-h-10 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
                    >
                      <option value="frame-bottom-center">Tepi Bawah Frame 16:9</option>
                      <option value="top-center">Tengah Atas</option>
                      <option value="top-right">Pojok Kanan Atas</option>
                      <option value="bottom-right">Pojok Kanan Bawah</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wm-scale" className="block text-xs text-[#A2ACBD]">
                      Skala Lebar ({draft.watermark.scale})
                    </label>
                    <input
                      id="wm-scale"
                      type="number"
                      step={0.02}
                      min={0.1}
                      max={1.2}
                      value={draft.watermark.scale}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          watermark: {
                            ...draft.watermark,
                            scale: parseFloat(e.target.value) || 0.48,
                          },
                        })
                      }
                      className="font-mono-tabular mt-1 min-h-10 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-4">
                <h3 className="text-sm font-bold">2. Video Outro 3 Detik (Clean Concat)</h3>
                <p className="mt-1 font-mono-tabular text-xs text-[#A2ACBD]">
                  {draft.outro.assetPath || "Belum diunggah (wajib ditaruh di akhir tanpa efek)"}
                </p>
                <label
                  htmlFor="outro-upload"
                  className="mt-3 inline-flex min-h-10 items-center rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3 text-xs font-semibold hover:border-[#C8F542]"
                >
                  Pilih Video Outro MP4
                </label>
                <input
                  id="outro-upload"
                  type="file"
                  accept="video/mp4"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadAsset("outro", f);
                  }}
                  className="sr-only"
                />

                <div className="mt-4">
                  <label htmlFor="camp-layout" className="block text-xs text-[#A2ACBD]">
                    Layout Default Campaign
                  </label>
                  <select
                    id="camp-layout"
                    value={draft.defaultLayout}
                    onChange={(e) =>
                      setDraft({ ...draft, defaultLayout: e.target.value as ClipLayout })
                    }
                    className="mt-1 min-h-10 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
                  >
                    <option value="meme-letterbox">Meme Letterbox (9:16 + 16:9 Utuh)</option>
                    <option value="split-gaming">Split Gaming (Facecam Atas + Gameplay Bawah)</option>
                    <option value="gameplay-pip">Gameplay Full + Facecam PiP</option>
                    <option value="talking-head">Talking Head 9:16</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="camp-hashtags" className="block text-xs font-bold text-[#F3F5F9]">
                Urutan Hashtag Wajib (pisahkan dengan spasi, urutan dipertahankan)
              </label>
              <input
                id="camp-hashtags"
                type="text"
                value={draft.hashtags.join(" ")}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    hashtags: e.target.value
                      .split(/\s+/)
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="font-mono-tabular mt-1.5 min-h-11 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="camp-rules" className="block text-xs font-bold text-[#F3F5F9]">
                Daftar Aturan Compliance Campaign (1 aturan per baris, dicek oleh Agent)
              </label>
              <textarea
                id="camp-rules"
                rows={5}
                value={draft.rules.join("\n")}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rules: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1.5 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3 text-xs leading-relaxed"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
