import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ClipLayout, HookConfig } from "../../lib/schemas";
import { LETTERBOX_TOP } from "../layouts/VideoStage";

export interface HookBannerProps {
  hook: HookConfig;
  layout: ClipLayout;
}

export const HookBanner: React.FC<HookBannerProps> = ({ hook, layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  if (!hook.enabled || !hook.text.trim() || sec < hook.startSec || sec > hook.endSec) {
    return null;
  }

  const localFrame = Math.max(0, Math.round((sec - hook.startSec) * fps));
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 210, mass: 0.7 },
  });

  if (hook.style === "white-top-strip") {
    const bottomEdge = layout === "meme-letterbox" ? 1920 - LETTERBOX_TOP : 1560;
    return (
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: bottomEdge,
          backgroundColor: "#FFFFFF",
          padding: "24px 38px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          zIndex: 25,
        }}
      >
        <span
          style={{
            color: "#090B0E",
            fontFamily: "Impact, 'Arial Black', 'Plus Jakarta Sans', sans-serif",
            fontWeight: 900,
            fontSize: 52,
            lineHeight: 1.12,
            letterSpacing: "0.01em",
            textTransform: "uppercase",
          }}
        >
          {hook.text}
        </span>
      </div>
    );
  }

  if (hook.style === "floating-meme") {
    return (
      <div
        style={{
          position: "absolute",
          left: 60,
          right: 60,
          top: layout === "meme-letterbox" ? 860 : 420,
          display: "flex",
          justifyContent: "center",
          textAlign: "center",
          transform: `scale(${0.92 + 0.08 * pop})`,
          zIndex: 25,
        }}
      >
        <span
          style={{
            color: "#FFFFFF",
            fontFamily: "'Plus Jakarta Sans', 'Segoe UI', sans-serif",
            fontWeight: 800,
            fontSize: 56,
            lineHeight: 1.15,
            textShadow: "0 4px 16px rgba(0,0,0,0.92), 0 2px 4px rgba(0,0,0,0.95)",
          }}
        >
          {hook.text}
        </span>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 64,
        top: 210,
        display: "flex",
        justifyContent: "center",
        transform: `scale(${0.88 + 0.12 * pop})`,
        zIndex: 25,
      }}
    >
      <div
        style={{
          backgroundColor: "#C8F542",
          color: "#0B0D11",
          padding: "20px 36px",
          borderRadius: 18,
          border: "4px solid #0B0D11",
          boxShadow: "0 10px 28px rgba(0,0,0,0.6)",
          fontFamily: "'Plus Jakarta Sans', 'Arial Black', sans-serif",
          fontWeight: 900,
          fontSize: 46,
          lineHeight: 1.15,
          textAlign: "center",
          textTransform: "uppercase",
        }}
      >
        {hook.text}
      </div>
    </div>
  );
};
