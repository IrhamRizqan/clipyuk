"use client";

import React, { useState } from "react";
import { copyTextToClipboard } from "../../lib/clipboard";
import type { CampaignPreset, ClipPlan, WatermarkAnchor } from "../../lib/schemas";

interface CampaignPostTabProps {
  clip: ClipPlan;
  campaign: CampaignPreset | null;
  onChange: (next: ClipPlan) => void;
}

export const CampaignPostTab: React.FC<CampaignPostTabProps> = ({
  clip,
  campaign,
  onChange,
}) => {
  const [copied, setCopied] = useState(false);
  const [copyBlocked, setCopyBlocked] = useState(false);

  async function handleCopyAll() {
    const fullText = [
      clip.postCopy.caption,
      clip.postCopy.commentBait,
      clip.postCopy.hashtags.join(" "),
    ]
      .filter((s) => s && s.trim().length > 0)
      .join("\n\n");
    const ok = await copyTextToClipboard(fullText);
    if (ok) {
      setCopyBlocked(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } else {
      setCopyBlocked(true);
      setTimeout(() => setCopyBlocked(false), 3000);
    }
  }

  return (
    <div className="space-y-5">
      {/* Virality Breakdown */}
      <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">Skor Potensi Views</span>
          <span className="rounded bg-[#C8F542] px-2 py-0.5 font-mono-tabular text-xs font-extrabold text-[#0B0D11]">
            {clip.viralityScore.total} / 100
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono-tabular text-[11px] text-[#A2ACBD]">
          <div>Hook: {clip.viralityScore.hook}</div>
          <div>Pacing: {clip.viralityScore.pacing}</div>
          <div>Meme: {clip.viralityScore.memePotential}</div>
        </div>
        {clip.viralityScore.reasoning && (
          <p className="mt-2 text-xs text-[#F3F5F9]">{clip.viralityScore.reasoning}</p>
        )}
      </div>

      {/* Campaign Compliance & Clean Outro */}
      <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">Status Aturan Campaign</span>
          <span
            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
              clip.compliance.passed
                ? "bg-[#C8F542]/15 text-[#C8F542]"
                : "bg-[#EF4444]/20 text-[#FCA5A5]"
            }`}
          >
            {clip.compliance.passed ? "AMAN PAYOUT" : "PERLU DICEK"}
          </span>
        </div>

        <label className="flex items-center justify-between gap-2 text-xs">
          <span>Tempel Outro 3 Detik Secara Clean (FFmpeg)</span>
          <input
            type="checkbox"
            checked={clip.includeOutro !== false}
            onChange={(e) => onChange({ ...clip, includeOutro: e.target.checked })}
            className="h-4 w-4 accent-[#C8F542]"
          />
        </label>
        <p className="text-[11px] text-[#A2ACBD]">
          Outro campaign ({campaign?.outro.assetPath || "belum diunggah"}) disambung setelah
          Remotion selesai agar bebas filter, zoom, dan subtitle sesuai rules Motion Klip.
        </p>

        <div className="border-t border-[#262D3D] pt-2.5">
          <label htmlFor="wm-override-anchor" className="block text-xs text-[#A2ACBD]">
            Override Posisi Watermark di Klip Ini
          </label>
          <select
            id="wm-override-anchor"
            value={clip.watermarkOverride?.anchor || campaign?.watermark.anchor || "frame-bottom-center"}
            onChange={(e) =>
              onChange({
                ...clip,
                watermarkOverride: {
                  enabled: true,
                  ...clip.watermarkOverride,
                  anchor: e.target.value as WatermarkAnchor,
                },
              })
            }
            className="mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
          >
            <option value="frame-bottom-center">Tepi Bawah Frame 16:9</option>
            <option value="top-center">Tengah Atas</option>
            <option value="top-right">Pojok Kanan Atas</option>
            <option value="bottom-right">Pojok Kanan Bawah</option>
          </select>
        </div>
      </div>

      {/* Ready-to-Post Copy */}
      <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3.5 space-y-3">
        <p className="text-xs font-bold">Caption, Pancingan Komentar & Hashtag Wajib</p>

        <div>
          <label htmlFor="post-caption" className="block text-[11px] text-[#A2ACBD]">
            Caption Utama
          </label>
          <input
            id="post-caption"
            type="text"
            value={clip.postCopy.caption}
            onChange={(e) =>
              onChange({
                ...clip,
                postCopy: { ...clip.postCopy, caption: e.target.value },
              })
            }
            className="mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2.5 text-xs"
          />
        </div>

        <div>
          <label htmlFor="post-bait" className="block text-[11px] text-[#A2ACBD]">
            Comment Bait (Pemicu Komentar Penonton)
          </label>
          <input
            id="post-bait"
            type="text"
            value={clip.postCopy.commentBait}
            onChange={(e) =>
              onChange({
                ...clip,
                postCopy: { ...clip.postCopy, commentBait: e.target.value },
              })
            }
            className="mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2.5 text-xs"
          />
        </div>

        <div>
          <label htmlFor="post-tags" className="block text-[11px] text-[#A2ACBD]">
            Hashtag Wajib (Urutan Sesuai Brief)
          </label>
          <input
            id="post-tags"
            type="text"
            value={clip.postCopy.hashtags.join(" ")}
            onChange={(e) =>
              onChange({
                ...clip,
                postCopy: {
                  ...clip.postCopy,
                  hashtags: e.target.value.split(/\s+/).filter(Boolean),
                },
              })
            }
            className="font-mono-tabular mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2.5 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleCopyAll()}
          className="min-h-11 w-full rounded-[6px] bg-[#C8F542] px-4 text-xs font-extrabold text-[#0B0D11]"
        >
          {copied
            ? "Tersalin ke Clipboard"
            : copyBlocked
            ? "Fokuskan Tab Lalu Klik Lagi"
            : "Salin Teks Siap Upload"}
        </button>
      </div>
    </div>
  );
};
