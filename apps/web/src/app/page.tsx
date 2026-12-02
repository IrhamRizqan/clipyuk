"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { buildAgentCurationPrompt } from "../lib/agent-prompt";
import { copyTextToClipboard } from "../lib/clipboard";
import type { CampaignPreset, ProjectSource, ProjectType } from "../lib/schemas";

type ProjectListItem = ProjectSource & { clipCount: number; hasCandidates: boolean };

export default function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [intakeTab, setIntakeTab] = useState<ProjectType>("youtube-vod");
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [localPath, setLocalPath] = useState("");
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [campaignId, setCampaignId] = useState("windah-gtavi-motionklip");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [projRes, campRes] = await Promise.all([
        fetch("/api/projects"),
        fetch("/api/campaigns"),
      ]);
      if (!projRes.ok || !campRes.ok) {
        throw new Error("Gagal memuat daftar proyek atau campaign lokal.");
      }
      const projData = await projRes.json();
      const campData = await campRes.json();
      setProjects(projData.projects || []);
      setCampaigns(campData.campaigns || []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Gagal memuat data studio.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    try {
      let res: Response;
      if (intakeTab === "local-file" && localFile) {
        const fd = new FormData();
        fd.set("type", "local-file");
        fd.set("title", title);
        fd.set("campaignId", campaignId);
        fd.set("file", localFile);
        res = await fetch("/api/projects", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: intakeTab,
            title,
            campaignId,
            sourceUrl,
            localPath,
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal membuat proyek baru.");
      }
      router.push(`/projects/${data.project.id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Gagal membuat proyek.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyPrompt(proj: ProjectListItem) {
    const camp =
      campaigns.find((c) => c.id === proj.campaignId) || campaigns[0];
    if (!camp) return;
    const stage =
      proj.type === "youtube-live"
        ? "live-clip"
        : proj.hasCandidates
        ? "curate"
        : "candidates";
    const prompt = buildAgentCurationPrompt({
      projectId: proj.id,
      stage,
      campaign: camp,
    });
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopyFailedId(null);
      setCopiedId(proj.id);
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      setCopyFailedId(proj.id);
      setTimeout(() => setCopyFailedId(null), 2500);
    }
  }

  async function handleDelete(projectId: string) {
    await fetch(`/api/projects/${encodeURIComponent(projectId)}`, { method: "DELETE" });
    await loadDashboard();
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-5 sm:p-6">
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            Mulai Sesi Klipping Baru
          </h1>
          <p className="mt-1 text-sm text-[#A2ACBD]">
            Pilih sumber video (YouTube VOD, YouTube Live aktif, atau file MP4 lokal),
            lalu salin prompt kurasi untuk dijalankan Agent di workspace ini.
          </p>

          <div
            role="tablist"
            aria-label="Mode Sumber Video"
            className="mt-5 grid grid-cols-3 gap-2 rounded-[6px] bg-[#0B0D11] p-1"
          >
            {(
              [
                { id: "youtube-vod", label: "YouTube VOD Scan" },
                { id: "youtube-live", label: "YouTube Live Watch" },
                { id: "local-file", label: "File MP4 Lokal" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={intakeTab === tab.id}
                onClick={() => setIntakeTab(tab.id)}
                className={`min-h-11 rounded-[6px] px-3 py-2 text-xs font-bold transition-colors ${
                  intakeTab === tab.id
                    ? "bg-[#C8F542] text-[#0B0D11]"
                    : "text-[#A2ACBD] hover:text-[#F3F5F9]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateProject} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="proj-title" className="block text-xs font-semibold text-[#A2ACBD]">
                  Judul Proyek (opsional)
                </label>
                <input
                  id="proj-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Windah GTA VI Malam Minggu"
                  className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 text-sm text-[#F3F5F9]"
                />
              </div>

              <div>
                <label htmlFor="proj-campaign" className="block text-xs font-semibold text-[#A2ACBD]">
                  Campaign Preset
                </label>
                <select
                  id="proj-campaign"
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 text-sm text-[#F3F5F9]"
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {intakeTab !== "local-file" ? (
              <div>
                <label htmlFor="proj-url" className="block text-xs font-semibold text-[#A2ACBD]">
                  {intakeTab === "youtube-live"
                    ? "Link YouTube Live Stream Aktif"
                    : "Link YouTube VOD / Replay Stream"}
                </label>
                <input
                  id="proj-url"
                  type="url"
                  required
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 text-sm text-[#F3F5F9]"
                />
                <p className="mt-1.5 text-xs text-[#A2ACBD]">
                  {intakeTab === "youtube-live"
                    ? "Menjalankan rolling buffer ringan 10 menit terakhir tanpa re-encode."
                    : "Hanya memindai transkrip & grafik Most Replayed terlebih dahulu tanpa mengunduh seluruh video berjam-jam."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="proj-local-path" className="block text-xs font-semibold text-[#A2ACBD]">
                    Path File MP4 di PC (disarankan untuk file besar agar tidak diduplikasi)
                  </label>
                  <input
                    id="proj-local-path"
                    type="text"
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    placeholder="C:\Videos\windah-stream.mp4"
                    className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 text-sm text-[#F3F5F9]"
                  />
                </div>
                <div>
                  <label htmlFor="proj-local-upload" className="block text-xs font-semibold text-[#A2ACBD]">
                    Atau pilih file MP4 langsung
                  </label>
                  <input
                    id="proj-local-upload"
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={(e) => setLocalFile(e.target.files?.[0] || null)}
                    className="mt-1.5 block w-full text-xs text-[#A2ACBD] file:mr-3 file:min-h-10 file:rounded-[6px] file:border-0 file:bg-[#1B202D] file:px-3 file:text-xs file:font-semibold file:text-[#F3F5F9]"
                  />
                </div>
              </div>
            )}

            {submitError && (
              <div className="rounded-[6px] border border-[#EF4444]/50 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full rounded-[6px] bg-[#C8F542] px-5 py-2.5 text-sm font-extrabold text-[#0B0D11] hover:brightness-105 disabled:opacity-50 sm:w-auto"
            >
              {submitting
                ? "Memproses Sumber Video..."
                : intakeTab === "youtube-live"
                ? "Mulai Proyek Live Watch"
                : intakeTab === "youtube-vod"
                ? "Pindai Cepat VOD YouTube"
                : "Impor File Video Lokal"}
            </button>
          </form>
        </div>

        <aside className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-5 sm:p-6">
          <h2 className="text-base font-bold">Alur Kerja Tanpa API Key</h2>
          <ol className="mt-3 space-y-3 text-xs leading-relaxed text-[#A2ACBD]">
            <li className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3">
              <strong className="text-[#F3F5F9]">1. Siapkan Campaign Preset:</strong> Unggah
              watermark resmi dan video outro 3 detik di menu Campaign Preset sekali saja.
            </li>
            <li className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3">
              <strong className="text-[#F3F5F9]">2. Pindai VOD atau Rekam Live:</strong> Buat
              proyek di samping, lalu klik tombol Salin Prompt Agent untuk diserahkan ke Agent
              di ruang chat.
            </li>
            <li className="rounded-[6px] border border-[#262D3D] bg-[#0B0D11] p-3">
              <strong className="text-[#F3F5F9]">3. Review & Klik Render:</strong> Hasil kurasi
              klip, hook meme, punch-in facecam, dan caption otomatis muncul di Studio untuk
              dirender ke MP4 1080x1920.
            </li>
          </ol>
        </aside>
      </section>

      <section aria-labelledby="recent-projects-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="recent-projects-heading" className="text-lg font-bold">
            Daftar Proyek Lokal
          </h2>
          <button
            type="button"
            onClick={() => loadDashboard()}
            className="min-h-10 rounded-[6px] border border-[#262D3D] bg-[#131720] px-3 text-xs font-semibold hover:border-[#C8F542]"
          >
            Muat Ulang
          </button>
        </div>

        {loading ? (
          <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
            Memuat daftar proyek dari folder data/projects...
          </div>
        ) : loadError ? (
          <div className="rounded-[10px] border border-[#EF4444]/50 bg-[#EF4444]/10 p-5 text-sm text-[#FCA5A5]">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => loadDashboard()}
              className="mt-3 min-h-10 rounded-[6px] bg-[#1B202D] px-3 text-xs font-semibold text-[#F3F5F9]"
            >
              Coba Lagi
            </button>
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
            Belum ada proyek klipping. Masukkan link YouTube VOD, link Live Stream, atau file MP4
            pada formulir di atas untuk membuat proyek pertamamu.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((proj) => (
              <article
                key={proj.id}
                className="flex flex-col justify-between rounded-[10px] border border-[#262D3D] bg-[#131720] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded border border-[#262D3D] bg-[#0B0D11] px-2 py-0.5 font-mono-tabular text-[11px] uppercase text-[#C8F542]">
                      {proj.type}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#A2ACBD]">
                      {proj.clipCount} klip siap
                    </span>
                  </div>
                  <h3 className="mt-3 line-clamp-2 text-base font-bold">{proj.title}</h3>
                  <p className="font-mono-tabular mt-1 text-xs text-[#A2ACBD]">
                    ID: {proj.id} | Durasi sumber: {Math.round(proj.durationSec)}s
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/projects/${encodeURIComponent(proj.id)}`}
                    className="inline-flex min-h-10 items-center rounded-[6px] bg-[#C8F542] px-3.5 text-xs font-extrabold text-[#0B0D11]"
                  >
                    Buka Ruang Proyek
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(proj)}
                    className="min-h-10 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3 text-xs font-semibold hover:border-[#C8F542]"
                  >
                    {copiedId === proj.id
                      ? "Prompt Tersalin"
                      : copyFailedId === proj.id
                      ? "Klik Lagi untuk Salin"
                      : "Salin Prompt Agent"}
                  </button>
                  {confirmDeleteId === proj.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          void handleDelete(proj.id);
                        }}
                        className="min-h-10 rounded-[6px] bg-[#EF4444] px-2.5 text-xs font-bold text-white"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-10 rounded-[6px] border border-[#262D3D] px-2.5 text-xs text-[#A2ACBD]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Hapus proyek ${proj.title}`}
                      onClick={() => setConfirmDeleteId(proj.id)}
                      className="min-h-10 rounded-[6px] border border-[#262D3D] px-2.5 text-xs text-[#A2ACBD] hover:border-[#EF4444] hover:text-[#EF4444]"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
