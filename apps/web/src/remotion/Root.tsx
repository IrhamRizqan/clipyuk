import React from "react";
import { Composition } from "remotion";
import { DEFAULT_CROP_CONFIG, type ClipPlan } from "../lib/schemas";
import { ClipYukComposition, type ClipYukCompositionProps } from "./ClipYukComposition";
import { buildKeepSegments, getTotalOutputDurationSec } from "./timeline-math";

const DEFAULT_PREVIEW_CLIP: ClipPlan = {
  id: "preview",
  title: "Preview Clip",
  status: "draft",
  viralityScore: { total: 85, hook: 85, pacing: 85, memePotential: 85, reasoning: "" },
  compliance: { passed: true, notes: [] },
  segmentPath: "projects/demo/segments/seg-1/clip.mp4",
  trimStartSec: 0,
  trimEndSec: 15,
  removeRanges: [],
  layout: "meme-letterbox",
  crop: DEFAULT_CROP_CONFIG,
  hook: {
    enabled: true,
    style: "white-top-strip",
    text: "SAMPLE HOOK",
    startSec: 0,
    endSec: 4,
  },
  captions: { enabled: true, preset: "submagic-pop", positionY: 0.74, words: [] },
  keyframes: [],
  overlays: [],
  sfx: [],
  bgm: { assetPath: "", volume: 0.2, duckingDb: -12 },
  includeOutro: true,
  postCopy: { caption: "", commentBait: "", hashtags: [] },
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ClipYukClip"
      component={ClipYukComposition as unknown as React.ComponentType<Record<string, unknown>>}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={450}
      defaultProps={
        {
          clip: DEFAULT_PREVIEW_CLIP,
          campaign: null,
          mediaBaseUrl: "http://127.0.0.1:3000",
        } satisfies ClipYukCompositionProps
      }
      calculateMetadata={({ props }) => {
        const typed = props as unknown as ClipYukCompositionProps;
        const kept = buildKeepSegments(
          typed.clip.trimStartSec,
          typed.clip.trimEndSec,
          typed.clip.removeRanges
        );
        const durSec = getTotalOutputDurationSec(kept);
        return {
          durationInFrames: Math.max(15, Math.round(durSec * 30)),
          fps: 30,
          width: 1080,
          height: 1920,
        };
      }}
    />
  );
};
