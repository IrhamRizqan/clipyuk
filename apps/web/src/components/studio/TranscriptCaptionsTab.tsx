"use client";

import React, { useState } from "react";
import type { CaptionPreset, ClipPlan, WordToken } from "../../lib/schemas";
import {
  buildKeepSegments,
  mapSourceTimeToOutput,
  shiftOutputEventsForCut,
} from "../../remotion/timeline-math";

interface TranscriptCaptionsTabProps {
  clip: ClipPlan;
  onChange: (next: ClipPlan) => void;
  onSeekSourceSec: (sourceSec: number) => void;
}

export const TranscriptCaptionsTab: React.FC<TranscriptCaptionsTabProps> = ({
  clip,
  onChange,
  onSeekSourceSec,
}) => {
  const [selectedWordIdx, setSelectedWordIdx] = useState<number | null>(null);
  const [cutStart, setCutStart] = useState(0);
  const [cutEnd, setCutEnd] = useState(0.8);

  function updateWord(idx: number, patch: Partial<WordToken>) {
    const words = clip.captions.words.map((w, i) => (i === idx ? { ...w, ...patch } : w));
    onChange({
      ...clip,
      captions: { ...clip.captions, words },
    });
  }

  function applyCutWithSync(cutStartSrc: number, cutEndSrc: number, nextWords: WordToken[]) {
    const prevKept = buildKeepSegments(clip.trimStartSec, clip.trimEndSec, clip.removeRanges);
    const outS = mapSourceTimeToOutput(cutStartSrc, prevKept);
    const outE = mapSourceTimeToOutput(cutEndSrc, prevKept);
    const shifted =
      outS !== null && outE !== null && outE > outS
        ? shiftOutputEventsForCut(clip, outS, outE)
        : clip;
    onChange({
      ...shifted,
      removeRanges: [...clip.removeRanges, { start: cutStartSrc, end: cutEndSrc }],
      captions: { ...clip.captions, words: nextWords },
    });
  }

  function deleteWordAndCutVideo(idx: number) {
    const target = clip.captions.words[idx];
    if (!target) return;
    const words = clip.captions.words.filter((_, i) => i !== idx);
    applyCutWithSync(target.start, target.end, words);
    setSelectedWordIdx(null);
  }

  function addSilenceCut() {
    if (cutEnd <= cutStart) return;
    applyCutWithSync(cutStart, cutEnd, clip.captions.words);
  }

  const activeWord =
    selectedWordIdx !== null ? clip.captions.words[selectedWordIdx] : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <label htmlFor="cap-enabled" className="text-xs font-bold">
          Tampilkan Subtitle Dinamis
        </label>
        <input
          id="cap-enabled"
          type="checkbox"
          checked={clip.captions.enabled}
          onChange={(e) =>
            onChange({
              ...clip,
              captions: { ...clip.captions, enabled: e.target.checked },
            })
          }
          className="h-4 w-4 accent-[#C8F542]"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cap-preset" className="block text-xs text-[#A2ACBD]">
            Gaya Subtitle
          </label>
          <select
            id="cap-preset"
            value={clip.captions.preset}
            onChange={(e) =>
              onChange({
                ...clip,
                captions: {
                  ...clip.captions,
                  preset: e.target.value as CaptionPreset,
                },
              })
            }
            className="mt-1 min-h-10 w-full rounded border border-[#262D3D] bg-[#0B0D11] px-2 text-xs"
          >
            <option value="submagic-pop">Submagic Pop</option>
            <option value="hormozi-bold">Hormozi Bold</option>
            <option value="glow-trend">Glow Trend</option>
            <option value="clean-minimal">Clean Minimal</option>
          </select>
        </div>

        <div>
          <label htmlFor="cap-pos-y" className="block text-xs text-[#A2ACBD]">
            Posisi Vertikal Y ({Math.round(clip.captions.positionY * 100)}%)
          </label>
          <input
            id="cap-pos-y"
            type="range"
            min={0.18}
            max={0.86}
            step={0.01}
            value={clip.captions.positionY}
            onChange={(e) =>
              onChange({
                ...clip,
                captions: {
                  ...clip.captions,
                  positionY: parseFloat(e.target.value),
                },
              })
            }
            className="mt-2.5 w-full accent-[#C8F542]"
          />
        </div>
      </div>

      <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3">
        <p className="text-xs font-bold">Transkrip Per Kata (Klik kata untuk edit / potong)</p>
        {clip.captions.words.length === 0 ? (
          <p className="mt-2 text-xs text-[#A2ACBD]">
            Belum ada kata di transkrip klip ini (atau klip fokus ke visual/musik tanpa subtitle).
          </p>
        ) : (
          <div className="mt-2.5 flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
            {clip.captions.words.map((w, idx) => (
              <button
                key={`${idx}-${w.start}`}
                type="button"
                onClick={() => {
                  setSelectedWordIdx(idx);
                  onSeekSourceSec(w.start);
                }}
                className={`min-h-8 rounded px-2 py-1 text-xs font-medium ${
                  selectedWordIdx === idx
                    ? "bg-[#C8F542] font-bold text-[#0B0D11]"
                    : w.emphasis
                    ? "border border-[#C8F542]/60 bg-[#1B202D] text-[#C8F542]"
                    : "bg-[#131720] text-[#F3F5F9] hover:bg-[#1B202D]"
                }`}
              >
                {w.text} {w.emoji || ""}
              </button>
            ))}
          </div>
        )}

        {activeWord && selectedWordIdx !== null && (
          <div className="mt-3 space-y-2.5 border-t border-[#262D3D] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="word-text" className="block text-[11px] text-[#A2ACBD]">
                  Teks Kata
                </label>
                <input
                  id="word-text"
                  type="text"
                  value={activeWord.text}
                  onChange={(e) => updateWord(selectedWordIdx, { text: e.target.value })}
                  className="mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="word-emoji" className="block text-[11px] text-[#A2ACBD]">
                  Emoji Pop (opsional)
                </label>
                <input
                  id="word-emoji"
                  type="text"
                  value={activeWord.emoji || ""}
                  onChange={(e) => updateWord(selectedWordIdx, { emoji: e.target.value })}
                  placeholder="Contoh: 😂"
                  className="mt-1 min-h-9 w-full rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={activeWord.emphasis}
                  onChange={(e) =>
                    updateWord(selectedWordIdx, { emphasis: e.target.checked })
                  }
                  className="accent-[#C8F542]"
                />
                <span>Highlight Kata Kunci</span>
              </label>

              <button
                type="button"
                onClick={() => deleteWordAndCutVideo(selectedWordIdx)}
                className="min-h-8 rounded border border-[#EF4444]/60 px-2.5 text-[11px] font-semibold text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                Hapus Kata + Jump-Cut Video
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3">
        <p className="text-xs font-bold">Jump-Cut Jeda Hening ({clip.removeRanges.length})</p>
        <div className="mt-2 flex items-end gap-2">
          <div>
            <label htmlFor="cut-s" className="block text-[11px] text-[#A2ACBD]">
              Dari (s)
            </label>
            <input
              id="cut-s"
              type="number"
              step={0.1}
              min={0}
              value={cutStart}
              onChange={(e) => setCutStart(parseFloat(e.target.value) || 0)}
              className="font-mono-tabular mt-1 min-h-9 w-20 rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="cut-e" className="block text-[11px] text-[#A2ACBD]">
              Sampai (s)
            </label>
            <input
              id="cut-e"
              type="number"
              step={0.1}
              min={0.1}
              value={cutEnd}
              onChange={(e) => setCutEnd(parseFloat(e.target.value) || 0.5)}
              className="font-mono-tabular mt-1 min-h-9 w-20 rounded border border-[#262D3D] bg-[#131720] px-2 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={addSilenceCut}
            className="min-h-9 rounded bg-[#1B202D] px-3 text-xs font-semibold hover:border hover:border-[#C8F542]"
          >
            Tambah Cut
          </button>
        </div>

        {clip.removeRanges.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {clip.removeRanges.map((r, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between rounded bg-[#131720] px-2.5 py-1.5 font-mono-tabular text-xs"
              >
                <span>
                  Cut {r.start.toFixed(2)}s - {r.end.toFixed(2)}s
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...clip,
                      removeRanges: clip.removeRanges.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-[#EF4444] hover:underline"
                >
                  Batal
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
