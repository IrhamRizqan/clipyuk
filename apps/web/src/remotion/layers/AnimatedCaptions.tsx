import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CaptionsConfig, WordToken } from "../../lib/schemas";
import { groupWordsIntoChunks } from "../timeline-math";

export interface AnimatedCaptionsProps {
  captions: CaptionsConfig;
  remappedWords: WordToken[];
}

export const AnimatedCaptions: React.FC<AnimatedCaptionsProps> = ({
  captions,
  remappedWords,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  if (!captions.enabled || remappedWords.length === 0) return null;

  const chunks = groupWordsIntoChunks(remappedWords, 3);
  const activeChunk = chunks.find((c) => sec >= c.start - 0.06 && sec <= c.end + 0.12);
  if (!activeChunk) return null;

  const topPx = Math.round(captions.positionY * 1920);
  const activeEmoji = activeChunk.words.find(
    (w) => w.emoji && sec >= w.start && sec <= w.end + 0.25
  )?.emoji;

  return (
    <div
      style={{
        position: "absolute",
        left: 56,
        right: 56,
        top: topPx,
        transform: "translateY(-50%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
        zIndex: 30,
        pointerEvents: "none",
      }}
    >
      {activeEmoji && (
        <span style={{ fontSize: 64, filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.65))" }}>
          {activeEmoji}
        </span>
      )}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "12px 16px",
          textAlign: "center",
        }}
      >
        {activeChunk.words.map((w, idx) => {
          const isCurrent = sec >= w.start - 0.03 && sec <= w.end + 0.05;
          const wordFrame = Math.max(0, Math.round((sec - w.start) * fps));
          const pop = isCurrent
            ? spring({
                frame: wordFrame,
                fps,
                config: { damping: 12, stiffness: 250, mass: 0.55 },
              })
            : 0;

          const accentColor = w.color || (w.emphasis ? "#C8F542" : "#FACC15");

          if (captions.preset === "glow-trend") {
            return (
              <span
                key={`${idx}-${w.start}`}
                style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontWeight: 800,
                  fontSize: 48,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  color: isCurrent || w.emphasis ? "#FF4D4D" : "#FFFFFF",
                  textShadow: isCurrent
                    ? "0 0 24px rgba(255,77,77,0.9), 0 4px 12px rgba(0,0,0,0.9)"
                    : "0 4px 14px rgba(0,0,0,0.9)",
                  transform: `scale(${1 + 0.08 * pop})`,
                }}
              >
                {w.text}
              </span>
            );
          }

          if (captions.preset === "clean-minimal") {
            return (
              <span
                key={`${idx}-${w.start}`}
                style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontWeight: 700,
                  fontSize: 44,
                  color: isCurrent ? accentColor : "#FFFFFF",
                  backgroundColor: "rgba(11,13,17,0.72)",
                  padding: "4px 14px",
                  borderRadius: 10,
                }}
              >
                {w.text}
              </span>
            );
          }

          const isHormozi = captions.preset === "hormozi-bold";
          return (
            <span
              key={`${idx}-${w.start}`}
              style={{
                fontFamily: "'Plus Jakarta Sans', Impact, 'Arial Black', sans-serif",
                fontWeight: 900,
                fontSize: isHormozi ? 62 : 56,
                textTransform: isHormozi ? "uppercase" : "none",
                color: isCurrent ? accentColor : w.emphasis ? accentColor : "#FFFFFF",
                WebkitTextStroke: "3px #000000",
                paintOrder: "stroke fill",
                textShadow: "0 6px 0 #000000, 0 10px 22px rgba(0,0,0,0.85)",
                transform: `scale(${1 + (isCurrent ? 0.14 * pop : 0)})`,
                display: "inline-block",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
