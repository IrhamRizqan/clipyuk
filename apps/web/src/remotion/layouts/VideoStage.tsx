import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import type { ClipLayout, CropConfig, CropRect, MotionKeyframe } from "../../lib/schemas";
import { computeCropBoxStyle, computeMotionTransform, type KeepSegment } from "../timeline-math";

export const LETTERBOX_TOP = 656;
export const LETTERBOX_HEIGHT = 608;

interface CroppedVideoViewportProps {
  videoUrl: string;
  keepSegments: KeepSegment[];
  crop: CropRect;
  viewportWidth: number;
  viewportHeight: number;
  muted?: boolean;
}

const CroppedVideoViewport: React.FC<CroppedVideoViewportProps> = ({
  videoUrl,
  keepSegments,
  crop,
  viewportWidth,
  viewportHeight,
  muted = false,
}) => {
  const { fps } = useVideoConfig();
  const box = computeCropBoxStyle(crop, viewportWidth, viewportHeight);

  return (
    <div
      style={{
        width: viewportWidth,
        height: viewportHeight,
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#000000",
      }}
    >
      {keepSegments.map((seg, idx) => {
        const fromFrame = Math.round(seg.outputStart * fps);
        const durFrames = Math.max(1, Math.round((seg.outputEnd - seg.outputStart) * fps));
        const startFrom = Math.round(seg.sourceStart * fps);
        const endAt = Math.max(startFrom + 1, Math.round(seg.sourceEnd * fps));

        return (
          <Sequence key={`${idx}-${fromFrame}`} from={fromFrame} durationInFrames={durFrames}>
            <OffthreadVideo
              src={videoUrl}
              startFrom={startFrom}
              endAt={endAt}
              muted={muted}
              style={{
                position: "absolute",
                width: box.width,
                height: box.height,
                left: box.left,
                top: box.top,
                maxWidth: "none",
                objectFit: "cover",
              }}
            />
          </Sequence>
        );
      })}
    </div>
  );
};

export interface VideoStageProps {
  videoUrl: string;
  layout: ClipLayout;
  crop: CropConfig;
  keepSegments: KeepSegment[];
  keyframes: MotionKeyframe[];
}

export const VideoStage: React.FC<VideoStageProps> = ({
  videoUrl,
  layout,
  crop,
  keepSegments,
  keyframes,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const outputSec = frame / fps;
  const motion = computeMotionTransform(outputSec, keyframes);

  const transformCss = `translate(${motion.translateX.toFixed(1)}px, ${motion.translateY.toFixed(1)}px) scale(${motion.scale.toFixed(4)})`;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {layout === "meme-letterbox" && (
        <div
          style={{
            position: "absolute",
            top: LETTERBOX_TOP,
            left: 0,
            width: 1080,
            height: LETTERBOX_HEIGHT,
            overflow: "hidden",
          }}
        >
          <div style={{ width: "100%", height: "100%", transform: transformCss, transformOrigin: "center center" }}>
            <CroppedVideoViewport
              videoUrl={videoUrl}
              keepSegments={keepSegments}
              crop={motion.facecamPunchIn ? crop.facecam : { x: 0, y: 0, w: 1, h: 1 }}
              viewportWidth={1080}
              viewportHeight={LETTERBOX_HEIGHT}
            />
          </div>
        </div>
      )}

      {layout === "split-gaming" && (
        <AbsoluteFill style={{ transform: transformCss, transformOrigin: "center center" }}>
          <div style={{ width: 1080, height: 672, borderBottom: "4px solid #0B0D11" }}>
            <CroppedVideoViewport
              videoUrl={videoUrl}
              keepSegments={keepSegments}
              crop={crop.facecam}
              viewportWidth={1080}
              viewportHeight={672}
            />
          </div>
          <div style={{ width: 1080, height: 1248 }}>
            <CroppedVideoViewport
              videoUrl={videoUrl}
              keepSegments={keepSegments}
              crop={motion.facecamPunchIn ? crop.facecam : crop.gameplay}
              viewportWidth={1080}
              viewportHeight={1248}
              muted
            />
          </div>
        </AbsoluteFill>
      )}

      {layout === "gameplay-pip" && (
        <AbsoluteFill style={{ transform: transformCss, transformOrigin: "center center" }}>
          <CroppedVideoViewport
            videoUrl={videoUrl}
            keepSegments={keepSegments}
            crop={motion.facecamPunchIn ? crop.facecam : crop.gameplay}
            viewportWidth={1080}
            viewportHeight={1920}
          />
          {!motion.facecamPunchIn && (
            <div
              style={{
                position: "absolute",
                left: 44,
                bottom: 340,
                width: 340,
                height: 250,
                borderRadius: 18,
                overflow: "hidden",
                border: "4px solid rgba(255,255,255,0.9)",
                boxShadow: "0 14px 34px rgba(0,0,0,0.65)",
              }}
            >
              <CroppedVideoViewport
                videoUrl={videoUrl}
                keepSegments={keepSegments}
                crop={crop.facecam}
                viewportWidth={340}
                viewportHeight={250}
                muted
              />
            </div>
          )}
        </AbsoluteFill>
      )}

      {layout === "talking-head" && (
        <AbsoluteFill style={{ transform: transformCss, transformOrigin: "center center" }}>
          <CroppedVideoViewport
            videoUrl={videoUrl}
            keepSegments={keepSegments}
            crop={crop.facecam}
            viewportWidth={1080}
            viewportHeight={1920}
          />
        </AbsoluteFill>
      )}

      {motion.flashOpacity > 0 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#FFFFFF",
            opacity: motion.flashOpacity,
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
