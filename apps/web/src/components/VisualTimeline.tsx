"use client";

import React, { useRef } from "react";
import type { ClipPlan } from "../lib/schemas";
import { pxRatioToTimeSec, spanStylePercent } from "./timeline-ui-math";

export type StudioTabId = "captions" | "hook" | "effects" | "campaign";

interface VisualTimelineProps {
  clip: ClipPlan;
  outputDurationSec: number;
  currentTimeSec: number;
  onSeek: (sec: number) => void;
  onSelectTab: (tab: StudioTabId, itemId?: string) => void;
  onTrimChange: (trimStartSec: number, trimEndSec: number) => void;
}

export const VisualTimeline: React.FC<VisualTimelineProps> = ({
  clip,
  outputDurationSec,
  currentTimeSec,
  onSeek,
  onSelectTab,
  onTrimChange,
}) => {
  const trackContainerRef = useRef<HTMLDivElement | null>(null);
  const playheadPct = Math.min(
    100,
    Math.max(0, (currentTimeSec / Math.max(0.1, outputDurationSec)) * 100)
  );

  function handleTimelineClick(e: React.MouseEvent) {
    const el = trackContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    onSeek(pxRatioToTimeSec(ratio, outputDurationSec));
  }

  return (
    <section
      aria-label="Timeline Multi-Track Visual"
      className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262D3D] pb-3">
        <div className="flex items-center gap-4">
          <span className="font-mono-tabular text-xs font-bold text-[#C8F542]">
            {currentTimeSec.toFixed(2)}s / {outputDurationSec.toFixed(2)}s
          </span>
          <span className="text-xs text-[#A2ACBD]">
            Klik area timeline untuk lompat detik, atau klik blok efek untuk mengeditnya di panel kiri.
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <label htmlFor="tl-trim-start" className="text-xs text-[#A2ACBD]">
              Trim Awal (s)
            </label>
            <input
              id="tl-trim-start"
              type="number"
              step={0.1}
              min={0}
              value={clip.trimStartSec}
              onChange={(e) => {
                const nextStart = Math.max(0, parseFloat(e.target.value) || 0);
                onTrimChange(nextStart, Math.max(nextStart + 0.5, clip.trimEndSec));
              }}
              className="font-mono-tabular min-h-9 w-20 rounded border border-[#262D3D] bg-[#0B0D11] px-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="tl-trim-end" className="text-xs text-[#A2ACBD]">
              Trim Akhir (s)
            </label>
            <input
              id="tl-trim-end"
              type="number"
              step={0.1}
              min={0.5}
              value={clip.trimEndSec}
              onChange={(e) =>
                onTrimChange(
                  clip.trimStartSec,
                  Math.max(clip.trimStartSec + 0.5, parseFloat(e.target.value) || 1)
                )
              }
              className="font-mono-tabular min-h-9 w-20 rounded border border-[#262D3D] bg-[#0B0D11] px-2 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[110px_1fr] gap-2">
        <div className="space-y-2 py-1 text-[11px] font-bold uppercase text-[#A2ACBD]">
          <div className="flex h-7 items-center">Video ({clip.removeRanges.length} cut)</div>
          <div className="flex h-7 items-center">Hook Banner</div>
          <div className="flex h-7 items-center">Motion / Zoom</div>
          <div className="flex h-7 items-center">Overlay Meme</div>
          <div className="flex h-7 items-center">Audio SFX</div>
        </div>

        <div
          ref={trackContainerRef}
          onClick={handleTimelineClick}
          className="relative cursor-pointer space-y-2 rounded-[6px] bg-[#0B0D11] p-1"
        >
          <div
            style={{ left: `${playheadPct}%` }}
            className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-[#C8F542]"
          />

          {/* Track 1: Video */}
          <div className="relative h-7 rounded bg-[#1B202D]">
            <div className="flex h-full items-center px-2 font-mono-tabular text-[11px] text-[#F3F5F9]">
              Segmen Aktif ({clip.layout})
            </div>
          </div>

          {/* Track 2: Hook */}
          <div className="relative h-7 rounded bg-[#131720]">
            {clip.hook.enabled && clip.hook.text && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTab("hook");
                }}
                style={{
                  left: `${spanStylePercent(clip.hook.startSec, clip.hook.endSec, outputDurationSec).leftPct}%`,
                  width: `${spanStylePercent(clip.hook.startSec, clip.hook.endSec, outputDurationSec).widthPct}%`,
                }}
                className="absolute top-0.5 h-6 truncate rounded bg-[#F3F5F9] px-2 text-left text-[11px] font-bold text-[#0B0D11]"
              >
                {clip.hook.text}
              </button>
            )}
          </div>

          {/* Track 3: Keyframes */}
          <div className="relative h-7 rounded bg-[#131720]">
            {clip.keyframes.map((kf) => {
              const pos = spanStylePercent(kf.startSec, kf.endSec, outputDurationSec);
              return (
                <button
                  key={kf.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTab("effects", kf.id);
                  }}
                  style={{ left: `${pos.leftPct}%`, width: `${pos.widthPct}%` }}
                  className="absolute top-0.5 h-6 truncate rounded bg-[#38BDF8] px-1.5 text-left text-[10px] font-bold text-[#0B0D11]"
                >
                  {kf.type}
                </button>
              );
            })}
          </div>

          {/* Track 4: Overlays */}
          <div className="relative h-7 rounded bg-[#131720]">
            {clip.overlays.map((ov) => {
              const pos = spanStylePercent(ov.startSec, ov.endSec, outputDurationSec);
              const missing = !ov.assetPath.trim();
              return (
                <button
                  key={ov.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTab("effects", ov.id);
                  }}
                  style={{ left: `${pos.leftPct}%`, width: `${pos.widthPct}%` }}
                  className={`absolute top-0.5 h-6 truncate rounded px-1.5 text-left text-[10px] font-bold ${
                    missing
                      ? "border border-dashed border-[#F59E0B] bg-[#F59E0B]/20 text-[#F59E0B]"
                      : "bg-[#F59E0B] text-[#0B0D11]"
                  }`}
                >
                  {ov.label}
                </button>
              );
            })}
          </div>

          {/* Track 5: SFX */}
          <div className="relative h-7 rounded bg-[#131720]">
            {clip.sfx.map((cue) => {
              const pos = spanStylePercent(
                cue.startSec,
                cue.startSec + 0.8,
                outputDurationSec
              );
              return (
                <button
                  key={cue.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTab("effects", cue.id);
                  }}
                  style={{ left: `${pos.leftPct}%`, width: `${Math.max(3, pos.widthPct)}%` }}
                  className="absolute top-0.5 h-6 truncate rounded bg-[#C8F542] px-1.5 text-left text-[10px] font-bold text-[#0B0D11]"
                >
                  SFX
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
