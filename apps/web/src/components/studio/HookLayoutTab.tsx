"use client";

import React from "react";
import type { ClipLayout, ClipPlan, CropConfig, HookStyle } from "../../lib/schemas";

interface HookLayoutTabProps {
  clip: ClipPlan;
  projectDefaultCrop: CropConfig;
  onChange: (next: ClipPlan) => void;
}

const LAYOUT_OPTIONS: Array<{ id: ClipLayout; title: string; desc: string }> = [
  {
    id: "meme-letterbox",
    title: "Meme Letterbox (9:16 + 16:9 Utuh)",
    desc: "Gaya Verrel Bramasta & Takut Dolar Kuning: gameplay 16:9 utuh + punch-in facecam.",
  },
  {
    id: "split-gaming",
    title: "Split Gaming (Atas-Bawah)",
    desc: "Facecam besar di atas (35%) dan gameplay penuh di bawah (65%).",
  },
  {
    id: "gameplay-pip",
    title: "Gameplay Full + Facecam PiP",
    desc: "Gameplay memenuhi layar vertikal dengan kartu facecam di pojok kiri bawah.",
  },
  {
    id: "talking-head",
    title: "Talking Head Fokus Wajah",
    desc: "Satu fokus kamera penuh 9:16 untuk monolog atau cerita.",
  },
];

export const HookLayoutTab: React.FC<HookLayoutTabProps> = ({
  clip,
  projectDefaultCrop,
  onChange,
}) => {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold">Pilih Format Layout 9:16</p>
        <div className="mt-2 space-y-2">
          {LAYOUT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ ...clip, layout: opt.id })}
              className={`w-full rounded-[6px] border p-3 text-left transition-colors ${
                clip.layout === opt.id
                  ? "border-[#C8F542] bg-[#1B202D]"
                  : "border-[#262D3D] bg-[#0B0D11] hover:border-[#A2ACBD]"
              }`}
            >
              <p className="text-xs font-bold text-[#F3F5F9]">{opt.title}</p>
              <p className="mt-0.5 text-[11px] text-[#A2ACBD]">{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <label htmlFor="hook-enabled" className="text-xs font-bold">
            Aktifkan Hook Pembuka / Teks Meme
          </label>
          <input
            id="hook-enabled"
            type="checkbox"
            checked={clip.hook.enabled}
            onChange={(e) =>
              onChange({
                ...clip,
                hook: { ...clip.hook, enabled: e.target.checked },
              })
            }
            className="h-4 w-4 accent-[#C8F542]"
          />
        </div>

        <div>
          <label htmlFor="hook-style" className="block text-xs text-[#A2ACBD]">
            Gaya Hook
          </label>
          <select
            id="hook-style"
            value={clip.hook.style}
            onChange={(e) =>
              onChange({
                ...clip,
                hook: { ...clip.hook, style: e.target.value as HookStyle },
              })
            }
            className="mt-1 min-h-10 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
          >
            <option value="white-top-strip">Strip Putih Atas (STRIMER TAKUT DOLAR KUNING)</option>
            <option value="floating-meme">Teks Meme Melayang (&quot;verrel bramasta&quot;)</option>
            <option value="bold-pill">Kartu Pill Kuning Volt</option>
          </select>
        </div>

        <div>
          <label htmlFor="hook-text" className="block text-xs text-[#A2ACBD]">
            Teks Hook
          </label>
          <textarea
            id="hook-text"
            rows={2}
            value={clip.hook.text}
            onChange={(e) =>
              onChange({
                ...clip,
                hook: { ...clip.hook, text: e.target.value },
              })
            }
            placeholder="Contoh: STRIMER TAKUT DOLAR KUNING 😂"
            className="mt-1 w-full rounded border border-[#262D3D] bg-[#131720] p-2 text-xs font-semibold"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="hook-start" className="block text-xs text-[#A2ACBD]">
              Mulai (detik)
            </label>
            <input
              id="hook-start"
              type="number"
              step={0.1}
              min={0}
              value={clip.hook.startSec}
              onChange={(e) =>
                onChange({
                  ...clip,
                  hook: { ...clip.hook, startSec: parseFloat(e.target.value) || 0 },
                })
              }
              className="font-mono-tabular mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="hook-end" className="block text-xs text-[#A2ACBD]">
              Selesai (detik)
            </label>
            <input
              id="hook-end"
              type="number"
              step={0.1}
              min={0.5}
              value={clip.hook.endSec}
              onChange={(e) =>
                onChange({
                  ...clip,
                  hook: { ...clip.hook, endSec: parseFloat(e.target.value) || 5 },
                })
              }
              className="font-mono-tabular mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3">
        <span className="text-xs text-[#A2ACBD]">Reset ke posisi crop global proyek</span>
        <button
          type="button"
          onClick={() => onChange({ ...clip, crop: projectDefaultCrop })}
          className="min-h-9 rounded border border-[#262D3D] bg-[#131720] px-3 text-xs font-semibold hover:border-[#38BDF8]"
        >
          Samakan Crop
        </button>
      </div>
    </div>
  );
};
