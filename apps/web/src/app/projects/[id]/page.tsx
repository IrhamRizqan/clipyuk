"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { CropConfigurator } from "../../../components/CropConfigurator";
import { LiveWatchBar } from "../../../components/LiveWatchBar";
import { buildAgentCurationPrompt } from "../../../lib/agent-prompt";
import { copyTextToClipboard } from "../../../lib/clipboard";
import type {
  CampaignPreset,
  CandidateWindow,
  ClipPlan,
  CropConfig,
  LiveState,
  ProjectClipsFile,
  ProjectSource,
} from "../../../lib/schemas";

interface ProjectDetailResponse {
  project: ProjectSource;
  campaign: CampaignPreset | null;
  clipsFile: ProjectClipsFile;
  candidates: CandidateWindow[];
  loudnessPeaks: Array<{ timeSec: number; peakDb: number }>;
  heatmapPoints: Array<{ startSec: number; endSec: number; score: number }>;
  segmentManifests: Array<{
    id: string;
    clipRelPath: string;
    contactSheetRelPath: string;
  }>;
  liveState: LiveState;
}

export default function ProjectWorkspacePage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;

  const [detail, setDetail] = useState<ProjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topicHint, setTopicHint] = useState("");
  const [copiedMsg, setCopiedMsg] = useState("");
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [syncBanner, setSyncBanner] = useState("");
  const [fetchingSegs, setFetchingSegs] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);

  const [rangeStart, setRangeStart] = useState(0);
  const [rangeEnd, setRangeEnd] = useState(60);

  const lastRevRef = useRef<number>(0);

  const loadDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Proyek tidak ditemukan.");
      setDetail(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat proyek.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/watch`);
        if (!res.ok) return;
        const rev = await res.json();
        if (lastRevRef.current !== 0 && rev.updatedAt > lastRevRef.current) {
          setSyncBanner("Pembaruan file dari Agent terdeteksi. Daftar klip dimuat ulang otomatis.");
          await loadDetail();
          setTimeout(() => setSyncBanner(""), 4500);
        }
        lastRevRef.current = rev.updatedAt;
        setDetail((prev) => (prev ? { ...prev, liveState: rev.liveState } : prev));
      } catch {
        // ignore transient poll
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [projectId, loadDetail]);

  async function handleCopyAgentPrompt(overrideClipId?: string, overrideNote?: string) {
    if (!detail || !detail.campaign) return;
    const hasSegments = detail.segmentManifests.length > 0;
    const stage = overrideClipId
      ? "live-clip"
      : hasSegments
      ? "curate"
      : "candidates";
    const prompt = buildAgentCurationPrompt({
      projectId,
      stage,
      campaign: detail.campaign,
      topicHint: overrideNote ?? topicHint,
      clipId: overrideClipId,
    });
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setPendingPrompt(null);
      setCopiedMsg(
        stage === "candidates"
          ? "Prompt pencari kandidat tersalin. Tempel ke chat Agent."
          : "Prompt rencana edit viral tersalin. Tempel ke chat Agent."
      );
      setTimeout(() => setCopiedMsg(""), 3500);
    } else {
      setPendingPrompt(prompt);
    }
  }

  async function handleCopyPendingPrompt() {
    if (!pendingPrompt) return;
    const ok = await copyTextToClipboard(pendingPrompt);
    if (ok) {
      setPendingPrompt(null);
      setCopiedMsg("Prompt rencana edit viral tersalin. Tempel ke chat Agent.");
      setTimeout(() => setCopiedMsg(""), 3500);
    }
  }

  async function handleFetchCandidates(customRange?: { startSec: number; endSec: number }) {
    setFetchingSegs(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/fetch-segments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(customRange || {}),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunduh & transkrip segmen.");
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses segmen.");
    } finally {
      setFetchingSegs(false);
    }
  }

  async function handleSaveGlobalCrop(nextCrop: CropConfig) {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ defaultCrop: nextCrop }),
    });
    if (res.ok) {
      await loadDetail();
    }
  }

  async function handleEnqueueRender(clipIds: string[]) {
    if (clipIds.length === 0) return;
    await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, clipIds }),
    });
    window.dispatchEvent(new CustomEvent("clipyuk:open-render-queue"));
  }

  async function handleCopyPostText(clip: ClipPlan) {
    const text = [
      clip.postCopy.caption,
      clip.postCopy.commentBait,
      clip.postCopy.hashtags.join(" "),
    ]
      .filter((s) => s && s.trim().length > 0)
      .join("\n\n");
    const ok = await copyTextToClipboard(text);
    setCopiedMsg(
      ok
        ? `Caption + hashtag "${clip.title}" tersalin.`
        : "Gagal menyalin otomatis. Fokuskan tab browser lalu klik lagi."
    );
    setTimeout(() => setCopiedMsg(""), 2500);
  }

  if (loading) {
    return (
      <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
        Memuat ruang proyek...
      </div>
    );
  }

  if (error && !detail) {
    return (
      <div className="rounded-[10px] border border-[#EF4444]/50 bg-[#EF4444]/10 p-6 text-sm text-[#FCA5A5]">
        <p>{error}</p>
        <Link
          href="/"
          className="mt-3 inline-flex min-h-10 items-center rounded-[6px] bg-[#1B202D] px-3 text-xs font-semibold text-[#F3F5F9]"
        >
          Kembali ke Daftar Proyek
        </Link>
      </div>
    );
  }

  if (!detail) return null;

  const {
    project,
    campaign,
    clipsFile,
    candidates,
    loudnessPeaks,
    heatmapPoints,
    segmentManifests,
    liveState,
  } = detail;
  const topHeatmapPeaks = [...(heatmapPoints || [])]
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .sort((a, b) => a.startSec - b.startSec);
  const sortedClips = [...clipsFile.clips].sort(
    (a, b) => b.viralityScore.total - a.viralityScore.total
  );
  const firstSegmentVideo = segmentManifests[0]
    ? `/api/media/${segmentManifests[0].clipRelPath.split("/").map(encodeURIComponent).join("/")}`
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-[10px] border border-[#262D3D] bg-[#131720] p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-[#262D3D] bg-[#0B0D11] px-2 py-0.5 font-mono-tabular text-[11px] uppercase text-[#C8F542]">
              {project.type}
            </span>
            {campaign && (
              <span className="rounded border border-[#262D3D] bg-[#1B202D] px-2 py-0.5 text-xs text-[#A2ACBD]">
                Campaign: {campaign.name}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-xl font-extrabold sm:text-2xl">{project.title}</h1>
          <p className="font-mono-tabular mt-1 text-xs text-[#A2ACBD]">
            ID: {project.id} | Segmen terunduh: {segmentManifests.length} | Klip kurasi:{" "}
            {sortedClips.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCropOpen((prev) => !prev)}
            className="min-h-11 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-4 text-xs font-semibold hover:border-[#38BDF8]"
          >
            {cropOpen ? "Tutup Kalibrasi Crop" : "Atur Kotak Facecam & Gameplay"}
          </button>

          {sortedClips.length > 0 && (
            <button
              type="button"
              onClick={() => handleEnqueueRender(sortedClips.map((c) => c.id))}
              className="min-h-11 rounded-[6px] bg-[#C8F542] px-4 text-xs font-extrabold text-[#0B0D11]"
            >
              Render Semua Klip ({sortedClips.length})
            </button>
          )}
        </div>
      </div>

      {syncBanner && (
        <div className="rounded-[6px] border border-[#C8F542]/50 bg-[#C8F542]/10 px-4 py-2.5 text-xs font-semibold text-[#C8F542]">
          {syncBanner}
        </div>
      )}

      {error && (
        <div className="rounded-[6px] border border-[#EF4444]/50 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {project.type === "youtube-live" && (
        <LiveWatchBar
          projectId={project.id}
          sourceUrl={project.sourceUrl}
          liveState={liveState}
          onClipCreated={(newClipId, note) => {
            void loadDetail();
            void handleCopyAgentPrompt(newClipId, note);
          }}
          onStateChanged={() => void loadDetail()}
        />
      )}

      {cropOpen && (
        <CropConfigurator
          crop={project.defaultCrop}
          previewVideoUrl={firstSegmentVideo}
          previewImageUrl={project.thumbnailUrl}
          onSave={handleSaveGlobalCrop}
        />
      )}

      <section className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-5">
        <h2 className="text-base font-bold">Jembatan Kurasi Agent (Tanpa API Key)</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="agent-topic-hint" className="block text-xs text-[#A2ACBD]">
              Instruksi topik / meme untuk Agent (opsional)
            </label>
            <input
              id="agent-topic-hint"
              type="text"
              value={topicHint}
              onChange={(e) => setTopicHint(e.target.value)}
              placeholder="Contoh: cari momen panik dolar kuning, pose meme terkini, atau reaksi jumpscare"
              className="mt-1 min-h-11 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <button
              type="button"
              onClick={() => void handleCopyAgentPrompt()}
              className="min-h-11 rounded-[6px] bg-[#C8F542] px-4 text-xs font-extrabold text-[#0B0D11]"
            >
              {segmentManifests.length === 0
                ? "1. Salin Prompt Cari Kandidat"
                : "2. Salin Prompt Rencana Edit Viral"}
            </button>

            {candidates.length > 0 && (
              <button
                type="button"
                disabled={fetchingSegs}
                onClick={() => void handleFetchCandidates()}
                className="min-h-11 rounded-[6px] border border-[#38BDF8] bg-[#1B202D] px-4 text-xs font-bold text-[#38BDF8] disabled:opacity-50"
              >
                {fetchingSegs
                  ? "Mengunduh & Whisper..."
                  : `Unduh & Transkrip ${candidates.length} Kandidat`}
              </button>
            )}
          </div>
        </div>
        {pendingPrompt && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#F59E0B]">
            <span>
              Segmen selesai dipotong saat tab tidak aktif, sehingga browser menahan salin otomatis.
            </span>
            <button
              type="button"
              onClick={() => void handleCopyPendingPrompt()}
              className="min-h-11 rounded-[6px] bg-[#C8F542] px-4 text-xs font-extrabold text-[#0B0D11]"
            >
              Salin Prompt Segmen Ini
            </button>
          </div>
        )}
        {copiedMsg && <p className="mt-2 text-xs font-semibold text-[#C8F542]">{copiedMsg}</p>}
      </section>

      {(project.needsTimeRange || project.fallbackRequired) && (
        <section className="rounded-[10px] border border-[#F59E0B]/50 bg-[#131720] p-5">
          <h2 className="text-sm font-bold text-[#F59E0B]">
            Pemilih Rentang Waktu & Deteksi Puncak Suara
          </h2>
          <p className="mt-1 text-xs text-[#A2ACBD]">
            {project.needsTimeRange
              ? "Video lokal berdurasi lebih dari 20 menit. Pilih lonjakan suara keras (teriak/tawa) atau masukkan detik manual agar RAM 16 GB tetap ringan."
              : "VOD YouTube ini tidak memiliki subtitle otomatis. Pilih rentang waktu yang ingin diunduh & ditranskrip dengan Whisper lokal."}
          </p>

          {loudnessPeaks.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {loudnessPeaks.map((pk, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setRangeStart(Math.max(0, Math.floor(pk.timeSec - 20)));
                    setRangeEnd(Math.floor(pk.timeSec + 25));
                  }}
                  className="font-mono-tabular min-h-9 rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-2.5 text-xs hover:border-[#F59E0B]"
                >
                  Lonjakan {Math.round(pk.timeSec)}s ({pk.peakDb} dB)
                </button>
              ))}
            </div>
          )}

          {topHeatmapPeaks.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {topHeatmapPeaks.map((pt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setRangeStart(Math.max(0, Math.floor(pt.startSec)));
                    setRangeEnd(Math.max(Math.floor(pt.startSec) + 20, Math.floor(pt.endSec)));
                  }}
                  className="font-mono-tabular min-h-9 rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-2.5 text-xs hover:border-[#C8F542]"
                >
                  Most Replayed {Math.round(pt.startSec)}s ({Math.round(pt.score * 100)}%)
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="slice-start" className="block text-xs text-[#A2ACBD]">
                Detik Mulai
              </label>
              <input
                id="slice-start"
                type="number"
                min={0}
                value={rangeStart}
                onChange={(e) => setRangeStart(Number(e.target.value))}
                className="font-mono-tabular mt-1 min-h-10 w-28 rounded border border-[#262D3D] bg-[#0B0D11] px-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="slice-end" className="block text-xs text-[#A2ACBD]">
                Detik Selesai
              </label>
              <input
                id="slice-end"
                type="number"
                min={1}
                value={rangeEnd}
                onChange={(e) => setRangeEnd(Number(e.target.value))}
                className="font-mono-tabular mt-1 min-h-10 w-28 rounded border border-[#262D3D] bg-[#0B0D11] px-2.5 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={fetchingSegs}
              onClick={() =>
                void handleFetchCandidates({ startSec: rangeStart, endSec: rangeEnd })
              }
              className="min-h-10 rounded-[6px] bg-[#F59E0B] px-4 text-xs font-extrabold text-[#0B0D11] disabled:opacity-50"
            >
              {fetchingSegs ? "Memotong & Transkrip..." : "Potong & Transkrip Rentang Ini"}
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="curated-clips-heading" className="space-y-4">
        <h2 id="curated-clips-heading" className="text-lg font-bold">
          Daftar Klip Hasil Kurasi ({sortedClips.length})
        </h2>

        {sortedClips.length === 0 ? (
          <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
            Belum ada klip di clips.json. Salin prompt kurasi di atas lalu tempelkan ke chat Agent
            agar Agent memilih momen terbaik dan menyusun hook, efek punch-in, serta caption viral
            secara otomatis.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {sortedClips.map((clip) => {
              const missingOverlays = clip.overlays.filter(
                (ov) => !ov.assetPath.trim() && ov.placeholderPrompt
              );
              const duration = Math.max(
                1,
                Math.round(
                  clip.trimEndSec -
                    clip.trimStartSec -
                    clip.removeRanges.reduce((acc, r) => acc + (r.end - r.start), 0)
                )
              );

              return (
                <article
                  key={clip.id}
                  className="flex flex-col justify-between rounded-[10px] border border-[#262D3D] bg-[#131720] p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#C8F542] px-2 py-0.5 font-mono-tabular text-xs font-extrabold text-[#0B0D11]">
                          Skor {clip.viralityScore.total}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            clip.compliance.passed
                              ? "bg-[#1B202D] text-[#C8F542]"
                              : "bg-[#EF4444]/20 text-[#FCA5A5]"
                          }`}
                        >
                          {clip.compliance.passed ? "Lolos Rules" : "Perlu Cek Rules"}
                        </span>
                        {missingOverlays.length > 0 && (
                          <span className="rounded bg-[#F59E0B]/20 px-2 py-0.5 text-[11px] font-semibold text-[#F59E0B]">
                            {missingOverlays.length} Slot Meme Menunggu Gambar
                          </span>
                        )}
                      </div>
                      <span className="font-mono-tabular text-xs text-[#A2ACBD]">
                        {duration}s | {clip.layout}
                      </span>
                    </div>

                    <h3 className="mt-3 text-base font-bold">{clip.title}</h3>
                    {clip.hook.enabled && clip.hook.text && (
                      <p className="mt-1.5 rounded bg-[#0B0D11] px-3 py-1.5 text-xs font-semibold text-[#F3F5F9]">
                        Hook: {clip.hook.text}
                      </p>
                    )}
                    {clip.viralityScore.reasoning && (
                      <p className="mt-2 text-xs text-[#A2ACBD]">
                        {clip.viralityScore.reasoning}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/projects/${encodeURIComponent(project.id)}/clips/${encodeURIComponent(
                        clip.id
                      )}`}
                      className="inline-flex min-h-10 items-center rounded-[6px] bg-[#C8F542] px-4 text-xs font-extrabold text-[#0B0D11]"
                    >
                      Buka Studio Editor
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleEnqueueRender([clip.id])}
                      className="min-h-10 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3.5 text-xs font-bold hover:border-[#C8F542]"
                    >
                      {clip.status === "rendered" ? "Render Ulang" : "Antrikan Render"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyPostText(clip)}
                      className="min-h-10 rounded-[6px] border border-[#262D3D] px-3 text-xs text-[#A2ACBD] hover:border-[#F3F5F9] hover:text-[#F3F5F9]"
                    >
                      Salin Caption + Hashtag
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
