"use client";

import { Player, type PlayerRef } from "@remotion/player";
import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SafeZoneOverlay } from "../../../../../components/SafeZoneOverlay";
import {
  VisualTimeline,
  type StudioTabId,
} from "../../../../../components/VisualTimeline";
import { CampaignPostTab } from "../../../../../components/studio/CampaignPostTab";
import { HookLayoutTab } from "../../../../../components/studio/HookLayoutTab";
import { MemesEffectsTab } from "../../../../../components/studio/MemesEffectsTab";
import { TranscriptCaptionsTab } from "../../../../../components/studio/TranscriptCaptionsTab";
import type {
  CampaignPreset,
  ClipPlan,
  ProjectSource,
} from "../../../../../lib/schemas";
import {
  ClipYukComposition,
  type ClipYukCompositionProps,
} from "../../../../../remotion/ClipYukComposition";
import {
  buildKeepSegments,
  getTotalDurationInFrames,
  getTotalOutputDurationSec,
  mapSourceTimeToOutput,
  shiftOutputEventsForCut,
} from "../../../../../remotion/timeline-math";

interface AssetEntry {
  name: string;
  relativePath: string;
}

export default function ClipStudioEditorPage() {
  const params = useParams<{ id: string; clipId: string }>();
  const projectId = params.id;
  const clipId = params.clipId;

  const playerRef = useRef<PlayerRef | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const dirtyClipRef = useRef<ClipPlan | null>(null);
  const lastRevRef = useRef<number>(0);

  const [project, setProject] = useState<ProjectSource | null>(null);
  const [campaign, setCampaign] = useState<CampaignPreset | null>(null);
  const [clip, setClip] = useState<ClipPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StudioTabId>("captions");
  const [safeZoneVisible, setSafeZoneVisible] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [syncNotice, setSyncNotice] = useState("");

  const [memeAssets, setMemeAssets] = useState<AssetEntry[]>([]);
  const [sfxAssets, setSfxAssets] = useState<AssetEntry[]>([]);
  const [bgmAssets, setBgmAssets] = useState<AssetEntry[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [projRes, assetsRes, watchRes] = await Promise.all([
        fetch(`/api/projects/${encodeURIComponent(projectId)}`),
        fetch("/api/assets"),
        fetch(`/api/projects/${encodeURIComponent(projectId)}/watch`),
      ]);
      const projData = await projRes.json();
      if (!projRes.ok) throw new Error(projData.error || "Gagal memuat data proyek.");

      if (watchRes.ok) {
        const rev = await watchRes.json();
        lastRevRef.current = rev.updatedAt || 0;
      }

      const assetsData = assetsRes.ok ? await assetsRes.json() : {};
      setMemeAssets(assetsData.memes || []);
      setSfxAssets(assetsData.sfx || []);
      setBgmAssets(assetsData.bgm || []);

      setProject(projData.project);
      setCampaign(projData.campaign);
      const found = (projData.clipsFile.clips || []).find(
        (c: ClipPlan) => c.id === clipId
      );
      if (!found) throw new Error(`Klip "${clipId}" tidak ditemukan di clips.json.`);
      setClip(found);
      dirtyClipRef.current = null;
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kesalahan memuat Studio Editor.");
    } finally {
      setLoading(false);
    }
  }, [projectId, clipId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Live sync detection when Agent updates clips.json from chat
  useEffect(() => {
    const timer = window.setInterval(async () => {
      if (dirtyClipRef.current) return;
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/watch`);
        if (!res.ok) return;
        const rev = await res.json();
        if (lastRevRef.current !== 0 && rev.updatedAt > lastRevRef.current) {
          lastRevRef.current = rev.updatedAt;
          setSyncNotice("Pembaruan dari Agent terdeteksi. Data klip disinkronkan.");
          await loadAll();
          setTimeout(() => setSyncNotice(""), 3500);
        } else {
          lastRevRef.current = rev.updatedAt;
        }
      } catch {
        // ignore transient poll
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [projectId, loadAll]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrame = (e: { detail: { frame: number } }) => {
      setCurrentFrame(e.detail.frame);
    };
    player.addEventListener("frameupdate", onFrame);
    return () => {
      player.removeEventListener("frameupdate", onFrame);
    };
  }, [loading, clip?.id]);

  const keepSegments = useMemo(() => {
    if (!clip) return [];
    return buildKeepSegments(clip.trimStartSec, clip.trimEndSec, clip.removeRanges);
  }, [clip]);

  const outputDurationSec = useMemo(
    () => getTotalOutputDurationSec(keepSegments),
    [keepSegments]
  );

  const durationInFrames = useMemo(
    () => getTotalDurationInFrames(keepSegments, 30),
    [keepSegments]
  );

  const flushSave = useCallback(
    async (explicitClip?: ClipPlan): Promise<boolean> => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const target = explicitClip || dirtyClipRef.current;
      if (!target) return true;

      const normalized: ClipPlan = {
        ...target,
        title: target.title.trim() || "Untitled Clip",
      };
      setSaveState("saving");
      try {
        const res = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/clips`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clip: normalized }),
          }
        );
        if (!res.ok) {
          setSaveState("error");
          return false;
        }
        dirtyClipRef.current = null;
        const watchRes = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/watch`
        );
        if (watchRes.ok) {
          const rev = await watchRes.json();
          lastRevRef.current = rev.updatedAt || lastRevRef.current;
        }
        setSaveState("saved");
        return true;
      } catch {
        setSaveState("error");
        return false;
      }
    },
    [projectId]
  );

  function persistClipUpdate(nextClip: ClipPlan) {
    setClip(nextClip);
    dirtyClipRef.current = nextClip;
    setSaveState("saving");

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void flushSave(nextClip);
    }, 450);
  }

  function seekToOutputSec(sec: number) {
    const frame = Math.max(
      0,
      Math.min(durationInFrames - 1, Math.round(sec * 30))
    );
    playerRef.current?.seekTo(frame);
    setCurrentFrame(frame);
  }

  function seekToSourceSec(sourceSec: number) {
    const mapped = mapSourceTimeToOutput(sourceSec, keepSegments);
    if (mapped !== null) {
      seekToOutputSec(mapped);
    }
  }

  async function handleUploadInlineAsset(
    category: "memes" | "sfx" | "bgm",
    file: File
  ): Promise<string | null> {
    const fd = new FormData();
    fd.set("category", category);
    fd.set("file", file);
    const res = await fetch("/api/assets", { method: "POST", body: fd });
    if (!res.ok) return null;
    const data = await res.json();
    const assetsRes = await fetch("/api/assets");
    if (assetsRes.ok) {
      const refreshed = await assetsRes.json();
      setMemeAssets(refreshed.memes || []);
      setSfxAssets(refreshed.sfx || []);
      setBgmAssets(refreshed.bgm || []);
    }
    return data.asset?.relativePath || null;
  }

  async function handleRenderThisClip() {
    if (!clip) return;
    const ok = await flushSave();
    if (!ok) return;
    await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, clipIds: [clip.id] }),
    });
    window.dispatchEvent(new CustomEvent("clipyuk:open-render-queue"));
  }

  if (loading) {
    return (
      <div className="rounded-[10px] border border-[#262D3D] bg-[#131720] p-6 text-sm text-[#A2ACBD]">
        Memuat Clip Studio Editor & komposisi Remotion...
      </div>
    );
  }

  if (error || !clip || !project) {
    return (
      <div className="rounded-[10px] border border-[#EF4444]/50 bg-[#EF4444]/10 p-6 text-sm text-[#FCA5A5]">
        <p>{error || "Data klip tidak tersedia."}</p>
        <Link
          href={`/projects/${encodeURIComponent(projectId)}`}
          className="mt-3 inline-flex min-h-10 items-center rounded-[6px] bg-[#1B202D] px-3 text-xs font-semibold text-[#F3F5F9]"
        >
          Kembali ke Proyek
        </Link>
      </div>
    );
  }

  const inputProps: ClipYukCompositionProps = {
    clip,
    campaign,
    mediaBaseUrl: "",
  };

  return (
    <div className="space-y-4">
      {syncNotice && (
        <div className="rounded-[6px] border border-[#C8F542]/50 bg-[#C8F542]/10 px-4 py-2 text-xs font-semibold text-[#C8F542]">
          {syncNotice}
        </div>
      )}

      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#262D3D] bg-[#131720] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}`}
            className="min-h-10 rounded-[6px] border border-[#262D3D] bg-[#0B0D11] px-3 py-2 text-xs font-semibold hover:border-[#C8F542]"
          >
            Kembali ke Daftar Klip
          </Link>
          <div>
            <input
              type="text"
              aria-label="Judul Klip"
              value={clip.title}
              onChange={(e) => persistClipUpdate({ ...clip, title: e.target.value })}
              onBlur={() => {
                if (!clip.title.trim()) {
                  persistClipUpdate({ ...clip, title: "Untitled Clip" });
                }
              }}
              className="rounded border border-transparent bg-transparent px-1.5 py-0.5 text-base font-extrabold hover:border-[#262D3D] focus:border-[#C8F542] focus:bg-[#0B0D11]"
            />
            <p className="font-mono-tabular px-1.5 text-[11px] text-[#A2ACBD]">
              Status simpan:{" "}
              {saveState === "saving"
                ? "Menyimpan..."
                : saveState === "saved"
                ? "Tersimpan otomatis"
                : saveState === "error"
                ? "Gagal menyimpan"
                : "Siap"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSafeZoneVisible((v) => !v)}
            className={`min-h-11 rounded-[6px] border px-3.5 text-xs font-bold ${
              safeZoneVisible
                ? "border-[#F59E0B] bg-[#F59E0B]/20 text-[#F59E0B]"
                : "border-[#262D3D] bg-[#1B202D] text-[#F3F5F9]"
            }`}
          >
            {safeZoneVisible ? "Sembunyikan Safe-Zone" : "Safe-Zone TikTok / Reels"}
          </button>

          <button
            type="button"
            onClick={() => void handleRenderThisClip()}
            className="min-h-11 rounded-[6px] bg-[#C8F542] px-5 text-xs font-extrabold text-[#0B0D11] hover:brightness-105"
          >
            Render MP4 Klip Ini
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace + Bottom Timeline */}
      <div className="grid gap-4 lg:grid-cols-[430px_1fr]">
        <div className="flex flex-col rounded-[10px] border border-[#262D3D] bg-[#131720]">
          <div
            role="tablist"
            aria-label="Panel Editor Klip"
            className="grid grid-cols-4 gap-1 border-b border-[#262D3D] bg-[#0B0D11] p-1.5"
          >
            {(
              [
                { id: "captions", label: "Subtitle" },
                { id: "hook", label: "Hook & Layout" },
                { id: "effects", label: "Meme & Efek" },
                { id: "campaign", label: "Post & Rules" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`min-h-10 rounded-[6px] px-2 text-xs font-bold ${
                  activeTab === t.id
                    ? "bg-[#C8F542] text-[#0B0D11]"
                    : "text-[#A2ACBD] hover:text-[#F3F5F9]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="max-h-[620px] flex-1 overflow-y-auto p-4">
            {activeTab === "captions" && (
              <TranscriptCaptionsTab
                clip={clip}
                onChange={persistClipUpdate}
                onSeekSourceSec={seekToSourceSec}
              />
            )}
            {activeTab === "hook" && (
              <HookLayoutTab
                clip={clip}
                projectDefaultCrop={project.defaultCrop}
                onChange={persistClipUpdate}
              />
            )}
            {activeTab === "effects" && (
              <MemesEffectsTab
                clip={clip}
                currentTimeSec={currentFrame / 30}
                memeAssets={memeAssets}
                sfxAssets={sfxAssets}
                bgmAssets={bgmAssets}
                onUploadAsset={handleUploadInlineAsset}
                onChange={persistClipUpdate}
              />
            )}
            {activeTab === "campaign" && (
              <CampaignPostTab
                clip={clip}
                campaign={campaign}
                onChange={persistClipUpdate}
              />
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-[10px] border border-[#262D3D] bg-[#0B0D11] p-4">
          <div className="relative aspect-[9/16] w-full max-w-[340px] overflow-hidden border border-[#262D3D] bg-black">
            <Player
              ref={playerRef}
              component={ClipYukComposition}
              inputProps={inputProps}
              durationInFrames={durationInFrames}
              compositionWidth={1080}
              compositionHeight={1920}
              fps={30}
              controls
              style={{ width: "100%", height: "100%" }}
            />
            <SafeZoneOverlay visible={safeZoneVisible} />
          </div>
          <p className="font-mono-tabular mt-2.5 text-xs text-[#A2ACBD]">
            WYSIWYG Monitor 1080x1920 (30fps) - Sama persis dengan hasil render MP4
          </p>
        </div>
      </div>

      <VisualTimeline
        clip={clip}
        outputDurationSec={outputDurationSec}
        currentTimeSec={currentFrame / 30}
        onSeek={seekToOutputSec}
        onSelectTab={(tab) => setActiveTab(tab)}
        onTrimChange={(trimStartSec, trimEndSec) => {
          const delta = trimStartSec - clip.trimStartSec;
          const adjusted =
            delta > 0 ? shiftOutputEventsForCut(clip, 0, delta) : clip;
          persistClipUpdate({ ...adjusted, trimStartSec, trimEndSec });
        }}
      />
    </div>
  );
}
