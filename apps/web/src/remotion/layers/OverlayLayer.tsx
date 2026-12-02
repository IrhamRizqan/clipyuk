import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { OverlayItem } from "../../lib/schemas";

export interface OverlayLayerProps {
  overlays: OverlayItem[];
  resolveUrl: (assetPath: string) => string;
}

export const OverlayLayer: React.FC<OverlayLayerProps> = ({ overlays, resolveUrl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  return (
    <>
      {overlays.map((ov) => {
        if (!ov.assetPath.trim() || sec < ov.startSec || sec > ov.endSec) {
          return null;
        }
        const elapsed = sec - ov.startSec;
        const remaining = ov.endSec - sec;

        const fadeIn =
          ov.fadeInSec > 0
            ? interpolate(elapsed, [0, ov.fadeInSec], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 1;
        const fadeOut =
          ov.fadeOutSec > 0
            ? interpolate(remaining, [0, ov.fadeOutSec], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 1;

        const finalOpacity = ov.opacity * Math.min(fadeIn, fadeOut);
        const localFrame = Math.max(0, Math.round(elapsed * fps));
        const animProgress = spring({
          frame: localFrame,
          fps,
          config: { damping: 14, stiffness: 190, mass: 0.7 },
        });

        let extraTransform = "";
        if (ov.animation === "pop") {
          extraTransform = ` scale(${0.75 + 0.25 * animProgress})`;
        } else if (ov.animation === "slide-up") {
          const dy = (1 - animProgress) * 48;
          extraTransform = ` translateY(${dy.toFixed(1)}px)`;
        }

        return (
          <img
            key={ov.id}
            src={resolveUrl(ov.assetPath)}
            alt={ov.label}
            style={{
              position: "absolute",
              left: `${(ov.x * 100).toFixed(2)}%`,
              top: `${(ov.y * 100).toFixed(2)}%`,
              width: `${(ov.width * 100).toFixed(2)}%`,
              transform: `translate(-50%, -50%)${extraTransform}`,
              opacity: finalOpacity,
              zIndex: 20,
              pointerEvents: "none",
            }}
          />
        );
      })}
    </>
  );
};
