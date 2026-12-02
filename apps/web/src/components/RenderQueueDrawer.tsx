"use client";

import React, { useEffect, useState } from "react";
import type { RenderJob } from "../lib/schemas";

interface RenderQueueDrawerProps {
  open: boolean;
  onClose: () => void;
  jobs: RenderJob[];
  onRefresh: () => void;
}

export const RenderQueueDrawer: React.FC<RenderQueueDrawerProps> = ({
  open,
  onClose,
  jobs,
  onRefresh,
}) => {
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [openingFolder, setOpeningFolder] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleCancel(jobId: string) {
    await fetch(`/api/render/${encodeURIComponent(jobId)}`, { method: "DELETE" });
    onRefresh();
  }

  async function handleOpenFolder(projectId?: string) {
    setOpeningFolder(true);
    try {
      await fetch("/api/exports/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: projectId || "" }),
      });
    } finally {
      setOpeningFolder(false);
    }
  }

  const previewJob = jobs.find((j) => j.id === previewJobId && j.outputPath);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Antrian Render MP4"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#262D3D] bg-[#131720] text-[#F3F5F9]">
        <div className="flex items-center justify-between border-b border-[#262D3D] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Antrian Render MP4</h2>
            <p className="text-xs text-[#A2ACBD]">
              Eksekusi berurutan 1 klip per giliran (1080x1920 + clean outro).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3 text-xs font-medium hover:border-[#C8F542]"
          >
            Tutup (Esc)
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#262D3D] bg-[#0B0D11] px-5 py-2.5">
          <span className="font-mono-tabular text-xs text-[#A2ACBD]">
            Total tugas: {jobs.length}
          </span>
          <button
            type="button"
            disabled={openingFolder}
            onClick={() => handleOpenFolder(jobs[0]?.projectId)}
            className="min-h-9 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3 text-xs font-medium text-[#F3F5F9] hover:border-[#C8F542] disabled:opacity-50"
          >
            {openingFolder ? "Membuka Explorer..." : "Buka Folder Exports"}
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {jobs.length === 0 ? (
            <div className="rounded-[10px] border border-[#262D3D] bg-[#0B0D11] p-5 text-sm text-[#A2ACBD]">
              Belum ada klip di antrian render. Buka salah satu proyek lalu klik tombol
              Render pada klip pilihanmu.
            </div>
          ) : (
            jobs.map((job) => {
              const pct = Math.round(job.progress * 100);
              const isRunning = job.status === "rendering" || job.status === "concat-outro";
              return (
                <div
                  key={job.id}
                  className="rounded-[10px] border border-[#262D3D] bg-[#1B202D] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{job.clipTitle}</p>
                      <p className="font-mono-tabular mt-0.5 text-xs text-[#A2ACBD]">
                        Status: {job.status.toUpperCase()} ({pct}%)
                      </p>
                    </div>
                    {(job.status === "queued" || isRunning) && (
                      <button
                        type="button"
                        onClick={() => handleCancel(job.id)}
                        className="min-h-9 rounded-[6px] border border-[#EF4444]/60 px-2.5 text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
                      >
                        Batalkan
                      </button>
                    )}
                    {job.status === "done" && job.outputPath && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewJobId(previewJobId === job.id ? null : job.id)
                        }
                        className="min-h-9 rounded-[6px] bg-[#C8F542] px-3 text-xs font-semibold text-[#0B0D11]"
                      >
                        {previewJobId === job.id ? "Tutup Preview" : "Putar Hasil"}
                      </button>
                    )}
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded bg-[#0B0D11]">
                    <div
                      className="h-full bg-[#C8F542] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {job.error && (
                    <p className="mt-2 rounded bg-[#EF4444]/15 p-2 text-xs text-[#FCA5A5]">
                      {job.error}
                    </p>
                  )}

                  {previewJob?.id === job.id && job.outputPath && (
                    <div className="mt-3 overflow-hidden rounded border border-[#262D3D] bg-black">
                      <video
                        src={`/api/media/${job.outputPath
                          .split("/")
                          .map(encodeURIComponent)
                          .join("/")}`}
                        controls
                        width={270}
                        height={480}
                        className="mx-auto aspect-[9/16] max-h-72 w-auto"
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
