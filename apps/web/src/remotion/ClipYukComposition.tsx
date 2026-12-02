import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, useVideoConfig } from "remotion";
import type { CampaignPreset, ClipPlan } from "../lib/schemas";
import { AnimatedCaptions } from "./layers/AnimatedCaptions";
import { HookBanner } from "./layers/HookBanner";
import { OverlayLayer } from "./layers/OverlayLayer";
import { WatermarkLayer } from "./layers/WatermarkLayer";
import { VideoStage } from "./layouts/VideoStage";
import { buildKeepSegments, computeBgmVolume, remapWordsToOutput } from "./timeline-math";

export interface ClipYukCompositionProps {
  clip: ClipPlan;
  campaign: CampaignPreset | null;
  mediaBaseUrl: string;
}

export function buildMediaUrl(mediaBaseUrl: string, relativePath: string): string {
  const cleanRel = relativePath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/^data\//, "");
  const encoded = cleanRel
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  const base = mediaBaseUrl.replace(/\/+$/, "");
  return `${base}/api/media/${encoded}`;
}

export const ClipYukComposition: React.FC<ClipYukCompositionProps> = ({
  clip,
  campaign,
  mediaBaseUrl,
}) => {
  const { fps } = useVideoConfig();

  const keepSegments = useMemo(
    () => buildKeepSegments(clip.trimStartSec, clip.trimEndSec, clip.removeRanges),
    [clip.trimStartSec, clip.trimEndSec, clip.removeRanges]
  );

  const remappedWords = useMemo(
    () => remapWordsToOutput(clip.captions.words, keepSegments),
    [clip.captions.words, keepSegments]
  );

  const resolveUrl = (assetPath: string) => buildMediaUrl(mediaBaseUrl, assetPath);
  const videoUrl = resolveUrl(clip.segmentPath);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <VideoStage
        videoUrl={videoUrl}
        layout={clip.layout}
        crop={clip.crop}
        keepSegments={keepSegments}
        keyframes={clip.keyframes}
      />

      <OverlayLayer overlays={clip.overlays} resolveUrl={resolveUrl} />

      <HookBanner hook={clip.hook} layout={clip.layout} />

      <AnimatedCaptions captions={clip.captions} remappedWords={remappedWords} />

      <WatermarkLayer
        campaign={campaign}
        override={clip.watermarkOverride}
        layout={clip.layout}
        resolveUrl={resolveUrl}
      />

      {clip.sfx.map((cue) => {
        if (!cue.assetPath.trim()) return null;
        const fromFrame = Math.max(0, Math.round(cue.startSec * fps));
        return (
          <Sequence key={cue.id} from={fromFrame}>
            <Audio src={resolveUrl(cue.assetPath)} volume={cue.volume} />
          </Sequence>
        );
      })}

      {clip.bgm.assetPath.trim() && (
        <Audio
          src={resolveUrl(clip.bgm.assetPath)}
          volume={(f) =>
            computeBgmVolume(f / fps, clip.bgm.volume, clip.bgm.duckingDb, remappedWords)
          }
          loop
        />
      )}
    </AbsoluteFill>
  );
};
