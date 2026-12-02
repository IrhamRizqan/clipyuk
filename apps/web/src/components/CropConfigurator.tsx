"use client";

import React, { useRef, useState } from "react";
import type { CropConfig, CropRect } from "../lib/schemas";
import { applyCropDragDelta, clampCropRect, type CropDragMode } from "./crop-math";

interface CropConfiguratorProps {
  crop: CropConfig;
  previewVideoUrl?: string;
  previewImageUrl?: string;
  onSave: (nextCrop: CropConfig) => Promise<void>;
}

export const CropConfigurator: React.FC<CropConfiguratorProps> = ({
  crop,
  previewVideoUrl,
  previewImageUrl,
  onSave,
}) => {
  const [draft, setDraft] = useState<CropConfig>(crop);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const stageRef = useRef<HTMLDivElement | null>(null);

  function startDrag(
    targetKey: "facecam" | "gameplay",
    mode: CropDragMode,
    e: React.PointerEvent
  ) {
    e.preventDefault();
    e.stopPropagation();
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origin: CropRect = { ...draft[targetKey] };

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      setDraft((prev) => ({
        ...prev,
        [targetKey]: applyCropDragDelta(origin, mode, dx, dy),
      }));
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function updateNumeric(
    targetKey: "facecam" | "gameplay",
    field: keyof CropRect,
    value: number
  ) {
    setDraft((prev) => ({
      ...prev,
      [targetKey]: clampCropRect({
        ...prev[targetKey],
        [field]: Number.isFinite(value) ? value : 0,
      }),
    }));
  }

  async function handleSave() {
    setSaving(true);
    setSavedMsg("");
    try {
      await onSave(draft);
      setSavedMsg("Posisi crop disimpan untuk seluruh klip di proyek ini.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Kalibrasi Kotak Facecam & Gameplay</h2>
          <p className="text-xs text-[#A2ACBD]">
            Geser kotak biru (Facecam) dan oranye (Gameplay) sekali saja untuk dipakai di
            Facecam Punch-In, Split Gaming, dan PiP.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="min-h-11 rounded-[6px] bg-[#C8F542] px-4 text-xs font-bold text-[#0B0D11] disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan Area Crop"}
        </button>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div
          ref={stageRef}
          className="relative aspect-video w-full select-none overflow-hidden rounded-[6px] border border-[#262D3D] bg-[#0B0D11]"
        >
          {previewVideoUrl ? (
            <video
              src={previewVideoUrl}
              muted
              playsInline
              preload="metadata"
              width={960}
              height={540}
              className="h-full w-full object-cover opacity-85"
            />
          ) : previewImageUrl ? (
            <img
              src={previewImageUrl}
              alt="Cuplikan sumber video"
              width={960}
              height={540}
              className="h-full w-full object-cover opacity-85"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-[#A2ACBD]">
              Frame pratinjau akan tampil otomatis setelah segmen diunduh.
            </div>
          )}

          {(
            [
              { key: "gameplay", label: "GAMEPLAY", color: "#F59E0B" },
              { key: "facecam", label: "FACECAM", color: "#38BDF8" },
            ] as const
          ).map(({ key, label, color }) => {
            const box = draft[key];
            return (
              <div
                key={key}
                onPointerDown={(e) => startDrag(key, "move", e)}
                style={{
                  left: `${box.x * 100}%`,
                  top: `${box.y * 100}%`,
                  width: `${box.w * 100}%`,
                  height: `${box.h * 100}%`,
                  borderColor: color,
                }}
                className="absolute cursor-move border-2 bg-black/20"
              >
                <span
                  style={{ backgroundColor: color }}
                  className="inline-block px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#0B0D11]"
                >
                  {label}
                </span>
                <button
                  type="button"
                  aria-label={`Ubah ukuran kotak ${label}`}
                  onPointerDown={(e) => startDrag(key, "resize-se", e)}
                  style={{ backgroundColor: color }}
                  className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize rounded-xs border border-[#0B0D11]"
                />
              </div>
            );
          })}
        </div>

        <div className="space-y-4">
          {(
            [
              { key: "facecam", title: "Koordinat Facecam (0..1)", badge: "text-[#38BDF8]" },
              { key: "gameplay", title: "Koordinat Gameplay (0..1)", badge: "text-[#F59E0B]" },
            ] as const
          ).map(({ key, title, badge }) => (
            <div
              key={key}
              className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3"
            >
              <p className={`text-xs font-bold ${badge}`}>{title}</p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {(["x", "y", "w", "h"] as const).map((field) => (
                  <div key={field}>
                    <label
                      htmlFor={`crop-${key}-${field}`}
                      className="block font-mono-tabular text-[11px] uppercase text-[#A2ACBD]"
                    >
                      {field}
                    </label>
                    <input
                      id={`crop-${key}-${field}`}
                      type="number"
                      step={0.01}
                      min={0}
                      max={1}
                      value={draft[key][field]}
                      onChange={(e) =>
                        updateNumeric(key, field, parseFloat(e.target.value))
                      }
                      className="font-mono-tabular mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs text-[#F3F5F9]"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {savedMsg && <p className="text-xs font-medium text-[#C8F542]">{savedMsg}</p>}
        </div>
      </div>
    </section>
  );
};
