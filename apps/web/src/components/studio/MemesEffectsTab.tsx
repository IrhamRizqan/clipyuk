"use client";

import React from "react";
import type {
  ClipPlan,
  MotionKeyframe,
  MotionKeyframeType,
  OverlayAnimation,
  OverlayItem,
} from "../../lib/schemas";

interface AssetOption {
  name: string;
  relativePath: string;
}

interface MemesEffectsTabProps {
  clip: ClipPlan;
  currentTimeSec: number;
  memeAssets: AssetOption[];
  sfxAssets: AssetOption[];
  bgmAssets: AssetOption[];
  onUploadAsset: (category: "memes" | "sfx" | "bgm", file: File) => Promise<string | null>;
  onChange: (next: ClipPlan) => void;
}

export const MemesEffectsTab: React.FC<MemesEffectsTabProps> = ({
  clip,
  currentTimeSec,
  memeAssets,
  sfxAssets,
  bgmAssets,
  onUploadAsset,
  onChange,
}) => {
  function addOverlay() {
    const start = Math.round(currentTimeSec * 10) / 10;
    const nextOv: OverlayItem = {
      id: `ov-${Date.now().toString(36)}`,
      label: "Meme Baru",
      kind: "image",
      assetPath: memeAssets[0]?.relativePath || "",
      startSec: start,
      endSec: start + 4,
      x: 0.5,
      y: 0.45,
      width: 0.44,
      opacity: 0.5,
      fadeInSec: 0.25,
      fadeOutSec: 0.3,
      animation: "fade",
    };
    onChange({ ...clip, overlays: [...clip.overlays, nextOv] });
  }

  function updateOverlay(id: string, patch: Partial<OverlayItem>) {
    onChange({
      ...clip,
      overlays: clip.overlays.map((ov) => (ov.id === id ? { ...ov, ...patch } : ov)),
    });
  }

  function addKeyframe(type: MotionKeyframeType) {
    const start = Math.round(currentTimeSec * 10) / 10;
    const dur = type === "beat-flash" ? 0.25 : 2.5;
    const kf: MotionKeyframe = {
      id: `kf-${Date.now().toString(36)}`,
      type,
      startSec: start,
      endSec: start + dur,
      intensity: 1,
    };
    onChange({ ...clip, keyframes: [...clip.keyframes, kf] });
  }

  function addSfxCue() {
    const defaultSfx =
      sfxAssets.find((s) => s.name.includes("vine-boom"))?.relativePath ||
      sfxAssets[0]?.relativePath ||
      "assets/sfx/vine-boom.wav";
    onChange({
      ...clip,
      sfx: [
        ...clip.sfx,
        {
          id: `sfx-${Date.now().toString(36)}`,
          assetPath: defaultSfx,
          startSec: Math.round(currentTimeSec * 10) / 10,
          volume: 0.8,
        },
      ],
    });
  }

  return (
    <div className="space-y-6">
      {/* Overlays */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold">Overlay Meme / Grafik ({clip.overlays.length})</p>
          <button
            type="button"
            onClick={addOverlay}
            className="min-h-9 rounded bg-[#1B202D] px-3 text-xs font-bold text-[#C8F542] hover:border hover:border-[#C8F542]"
          >
            + Tambah Overlay
          </button>
        </div>

        {clip.overlays.length === 0 ? (
          <p className="rounded border border-[#262D3D] bg-[#0B0D11] p-3 text-xs text-[#A2ACBD]">
            Belum ada overlay meme atau grafik pada klip ini.
          </p>
        ) : (
          clip.overlays.map((ov) => {
            const missing = !ov.assetPath.trim();
            return (
              <div
                key={ov.id}
                className={`space-y-2.5 rounded-[6px] border p-3 ${
                  missing
                    ? "border-[#F59E0B] bg-[#F59E0B]/10"
                    : "border-[#262D3D] bg-[#0B0D11]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    aria-label="Label Overlay"
                    value={ov.label}
                    onChange={(e) => updateOverlay(ov.id, { label: e.target.value })}
                    className="min-h-8 rounded border border-[#262D3D] bg-[#131720] px-2 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...clip,
                        overlays: clip.overlays.filter((item) => item.id !== ov.id),
                      })
                    }
                    className="text-xs text-[#EF4444] hover:underline"
                  >
                    Hapus
                  </button>
                </div>

                {ov.placeholderPrompt && (
                  <p className="rounded bg-[#131720] px-2.5 py-1.5 text-[11px] text-[#F59E0B]">
                    Saran Agent: {ov.placeholderPrompt}
                  </p>
                )}

                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <select
                    aria-label="Pilih File Gambar Meme"
                    value={ov.assetPath}
                    onChange={(e) => updateOverlay(ov.id, { assetPath: e.target.value })}
                    className="min-h-9 rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
                  >
                    <option value="">-- Pilih dari Pustaka Meme --</option>
                    {memeAssets.map((m) => (
                      <option key={m.relativePath} value={m.relativePath}>
                        {m.name}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex min-h-9 items-center rounded bg-[#C8F542] px-2.5 text-[11px] font-extrabold text-[#0B0D11]">
                    Unggah PNG/GIF
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const rel = await onUploadAsset("memes", f);
                        if (rel) {
                          updateOverlay(ov.id, {
                            assetPath: rel,
                            kind: f.name.toLowerCase().endsWith(".gif") ? "gif" : "image",
                          });
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono-tabular text-[11px]">
                  <div>
                    <label className="block text-[#A2ACBD]">Mulai (s)</label>
                    <input
                      type="number"
                      step={0.1}
                      value={ov.startSec}
                      onChange={(e) =>
                        updateOverlay(ov.id, { startSec: parseFloat(e.target.value) || 0 })
                      }
                      className="mt-0.5 min-h-8 w-full rounded border border-[#262D3D] bg-[#131720] px-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[#A2ACBD]">Selesai (s)</label>
                    <input
                      type="number"
                      step={0.1}
                      value={ov.endSec}
                      onChange={(e) =>
                        updateOverlay(ov.id, { endSec: parseFloat(e.target.value) || 1 })
                      }
                      className="mt-0.5 min-h-8 w-full rounded border border-[#262D3D] bg-[#131720] px-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[#A2ACBD]">Opacity ({ov.opacity})</label>
                    <input
                      type="number"
                      step={0.05}
                      min={0.05}
                      max={1}
                      value={ov.opacity}
                      onChange={(e) =>
                        updateOverlay(ov.id, { opacity: parseFloat(e.target.value) || 0.5 })
                      }
                      className="mt-0.5 min-h-8 w-full rounded border border-[#262D3D] bg-[#131720] px-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 font-mono-tabular text-[11px]">
                  <div>
                    <label className="block text-[#A2ACBD]">X</label>
                    <input
                      type="number"
                      step={0.02}
                      min={0}
                      max={1}
                      value={ov.x}
                      onChange={(e) =>
                        updateOverlay(ov.id, { x: parseFloat(e.target.value) || 0.5 })
                      }
                      className="mt-0.5 min-h-8 w-full rounded border border-[#262D3D] bg-[#131720] px-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[#A2ACBD]">Y</label>
                    <input
                      type="number"
                      step={0.02}
                      min={0}
                      max={1}
                      value={ov.y}
                      onChange={(e) =>
                        updateOverlay(ov.id, { y: parseFloat(e.target.value) || 0.45 })
                      }
                      className="mt-0.5 min-h-8 w-full rounded border border-[#262D3D] bg-[#131720] px-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[#A2ACBD]">Lebar</label>
                    <input
                      type="number"
                      step={0.02}
                      min={0.1}
                      max={1}
                      value={ov.width}
                      onChange={(e) =>
                        updateOverlay(ov.id, { width: parseFloat(e.target.value) || 0.45 })
                      }
                      className="mt-0.5 min-h-8 w-full rounded border border-[#262D3D] bg-[#131720] px-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[#A2ACBD]">Animasi</label>
                    <select
                      value={ov.animation}
                      onChange={(e) =>
                        updateOverlay(ov.id, {
                          animation: e.target.value as OverlayAnimation,
                        })
                      }
                      className="mt-0.5 min-h-8 w-full rounded border border-[#262D3D] bg-[#131720] px-1"
                    >
                      <option value="fade">Fade</option>
                      <option value="pop">Pop</option>
                      <option value="slide-up">Slide</option>
                      <option value="none">None</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Motion Keyframes */}
      <div className="space-y-2.5 border-t border-[#262D3D] pt-4">
        <p className="text-xs font-bold">Efek Kamera & Punch-In ({clip.keyframes.length})</p>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "facecam-punch-in", label: "+ Facecam Punch-In" },
              { id: "zoom-in", label: "+ Zoom-In" },
              { id: "shake", label: "+ Camera Shake" },
              { id: "beat-flash", label: "+ Beat Flash" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => addKeyframe(btn.id)}
              className="min-h-8 rounded border border-[#262D3D] bg-[#1B202D] px-2.5 text-[11px] font-semibold hover:border-[#38BDF8]"
            >
              {btn.label}
            </button>
          ))}
        </div>

        {clip.keyframes.map((kf) => (
          <div
            key={kf.id}
            className="grid grid-cols-[1fr_70px_70px_auto] items-center gap-2 rounded bg-[#0B0D11] p-2 font-mono-tabular text-xs"
          >
            <span className="truncate font-semibold text-[#38BDF8]">{kf.type}</span>
            <input
              type="number"
              step={0.1}
              aria-label="Mulai Keyframe"
              value={kf.startSec}
              onChange={(e) =>
                onChange({
                  ...clip,
                  keyframes: clip.keyframes.map((item) =>
                    item.id === kf.id
                      ? { ...item, startSec: parseFloat(e.target.value) || 0 }
                      : item
                  ),
                })
              }
              className="min-h-8 rounded border border-[#262D3D] bg-[#131720] px-1.5"
            />
            <input
              type="number"
              step={0.1}
              aria-label="Selesai Keyframe"
              value={kf.endSec}
              onChange={(e) =>
                onChange({
                  ...clip,
                  keyframes: clip.keyframes.map((item) =>
                    item.id === kf.id
                      ? { ...item, endSec: parseFloat(e.target.value) || 1 }
                      : item
                  ),
                })
              }
              className="min-h-8 rounded border border-[#262D3D] bg-[#131720] px-1.5"
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...clip,
                  keyframes: clip.keyframes.filter((item) => item.id !== kf.id),
                })
              }
              className="text-[#EF4444]"
            >
              X
            </button>
          </div>
        ))}
      </div>

      {/* Audio SFX & BGM */}
      <div className="space-y-3 border-t border-[#262D3D] pt-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold">Efek Suara SFX ({clip.sfx.length})</p>
          <button
            type="button"
            onClick={addSfxCue}
            className="min-h-8 rounded bg-[#1B202D] px-2.5 text-[11px] font-bold text-[#C8F542]"
          >
            + Tambah SFX di {currentTimeSec.toFixed(1)}s
          </button>
        </div>

        {clip.sfx.map((cue) => (
          <div
            key={cue.id}
            className="grid grid-cols-[1fr_72px_auto] items-center gap-2 rounded bg-[#0B0D11] p-2 text-xs"
          >
            <select
              aria-label="Pilih File SFX"
              value={cue.assetPath}
              onChange={(e) =>
                onChange({
                  ...clip,
                  sfx: clip.sfx.map((s) =>
                    s.id === cue.id ? { ...s, assetPath: e.target.value } : s
                  ),
                })
              }
              className="min-h-8 rounded border border-[#262D3D] bg-[#131720] px-1.5"
            >
              {sfxAssets.map((a) => (
                <option key={a.relativePath} value={a.relativePath}>
                  {a.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              step={0.1}
              aria-label="Detik SFX"
              value={cue.startSec}
              onChange={(e) =>
                onChange({
                  ...clip,
                  sfx: clip.sfx.map((s) =>
                    s.id === cue.id
                      ? { ...s, startSec: parseFloat(e.target.value) || 0 }
                      : s
                  ),
                })
              }
              className="font-mono-tabular min-h-8 rounded border border-[#262D3D] bg-[#131720] px-1.5"
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...clip,
                  sfx: clip.sfx.filter((s) => s.id !== cue.id),
                })
              }
              className="text-[#EF4444]"
            >
              X
            </button>
          </div>
        ))}

        <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3 space-y-2">
          <label htmlFor="bgm-select" className="block text-xs font-bold">
            Musik Latar BGM (Auto-Ducking Saat Bicara)
          </label>
          <select
            id="bgm-select"
            value={clip.bgm.assetPath}
            onChange={(e) =>
              onChange({
                ...clip,
                bgm: { ...clip.bgm, assetPath: e.target.value },
              })
            }
            className="min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
          >
            <option value="">-- Tanpa BGM --</option>
            {bgmAssets.map((b) => (
              <option key={b.relativePath} value={b.relativePath}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <label htmlFor="bgm-vol" className="block text-[#A2ACBD]">
                Volume BGM ({clip.bgm.volume})
              </label>
              <input
                id="bgm-vol"
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={clip.bgm.volume}
                onChange={(e) =>
                  onChange({
                    ...clip,
                    bgm: { ...clip.bgm, volume: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full accent-[#C8F542]"
              />
            </div>
            <div>
              <label htmlFor="bgm-duck" className="block text-[#A2ACBD]">
                Ducking Suara ({clip.bgm.duckingDb} dB)
              </label>
              <input
                id="bgm-duck"
                type="range"
                min={-24}
                max={0}
                step={1}
                value={clip.bgm.duckingDb}
                onChange={(e) =>
                  onChange({
                    ...clip,
                    bgm: { ...clip.bgm, duckingDb: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full accent-[#C8F542]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
