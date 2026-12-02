"use client";

import React, { useState } from "react";
import type { LiveState } from "../lib/schemas";

interface LiveWatchBarProps {
  projectId: string;
  sourceUrl?: string;
  liveState: LiveState;
  onClipCreated: (clipId: string, note: string) => void;
  onStateChanged: () => void;
}

export const LiveWatchBar: React.FC<LiveWatchBarProps> = ({
  projectId,
  sourceUrl,
  liveState,
  onClipCreated,
  onStateChanged,
}) => {
  const [note, setNote] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isRunning = liveState.status === "running";
  const mbUsed = (liveState.diskBytes / (1024 * 1024)).toFixed(1);

  async function triggerLiveAction(action: "start" | "stop" | "clip", seconds?: number) {
    setBusyAction(seconds ? `clip-${seconds}` : action);
    setError(null);
    try {
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          action,
          url: sourceUrl,
          seconds,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menjalankan aksi live");
      }
      if (action === "clip" && data.clipId) {
        onClipCreated(data.clipId, note);
        setNote("");
      }
      onStateChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kesalahan live buffer");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <section
      aria-label="Kontrol Live Stream Buffer"
      className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`inline-block h-3 w-3 rounded-full ${
              isRunning ? "bg-[#EF4444]" : "bg-[#A2ACBD]"
            }`}
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide">
              Mode Live Buffer {isRunning ? "(Merekam Rolling 10 Menit)" : "(Berhenti)"}
            </h2>
            <p className="font-mono-tabular mt-0.5 text-xs text-[#A2ACBD]">
              Tersimpan: {liveState.bufferedSec}s ({liveState.segmentCount} segmen, {mbUsed} MB)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isRunning ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => triggerLiveAction("start")}
              className="min-h-11 rounded-[6px] bg-[#C8F542] px-4 text-xs font-bold text-[#0B0D11] disabled:opacity-50"
            >
              {busyAction === "start" ? "Menyalakan..." : "Mulai Live Buffer"}
            </button>
          ) : (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => triggerLiveAction("stop")}
              className="min-h-11 rounded-[6px] border border-[#EF4444] px-3.5 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/10 disabled:opacity-50"
            >
              {busyAction === "stop" ? "Menghentikan..." : "Hentikan Live Watch"}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor="live-quick-note" className="block text-xs font-medium text-[#A2ACBD]">
            Catatan cepat momen (opsional, dikirim ke prompt Agent)
          </label>
          <input
            id="live-quick-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: pose jongkok mirip Verrel / teriak takut dolar kuning"
            className="mt-1 min-h-11 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 text-sm text-[#F3F5F9]"
          />
        </div>

        <div className="flex flex-wrap items-end gap-2">
          {[30, 60, 90].map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={busyAction !== null || liveState.segmentCount === 0}
              onClick={() => triggerLiveAction("clip", sec)}
              className="min-h-11 rounded-[6px] bg-[#C8F542] px-4 text-xs font-extrabold text-[#0B0D11] hover:brightness-105 disabled:opacity-40"
            >
              {busyAction === `clip-${sec}` ? `Memotong ${sec}s...` : `Clip ${sec}s Terakhir`}
            </button>
          ))}
        </div>
      </div>

      {(error || liveState.error) && (
        <p className="mt-3 rounded-[6px] border border-[#EF4444]/50 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
          {error || liveState.error}
        </p>
      )}
    </section>
  );
};
