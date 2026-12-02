import React from "react";
import type { CampaignPreset, ClipLayout, ClipPlan } from "../../lib/schemas";
import { LETTERBOX_HEIGHT, LETTERBOX_TOP } from "../layouts/VideoStage";

export interface WatermarkLayerProps {
  campaign: CampaignPreset | null;
  override: ClipPlan["watermarkOverride"];
  layout: ClipLayout;
  resolveUrl: (assetPath: string) => string;
}

export const WatermarkLayer: React.FC<WatermarkLayerProps> = ({
  campaign,
  override,
  layout,
  resolveUrl,
}) => {
  if (!campaign || !campaign.watermark.assetPath.trim()) return null;
  if (override && override.enabled === false) return null;

  const anchor = override?.anchor ?? campaign.watermark.anchor;
  const offsetX = override?.offsetX ?? campaign.watermark.offsetX;
  const offsetY = override?.offsetY ?? campaign.watermark.offsetY;
  const scale = override?.scale ?? campaign.watermark.scale;
  const opacity = override?.opacity ?? campaign.watermark.opacity;

  const widthPx = Math.round(1080 * scale);
  let stylePos: React.CSSProperties = {};

  if (anchor === "frame-bottom-center") {
    const frameBottomY =
      layout === "meme-letterbox" ? LETTERBOX_TOP + LETTERBOX_HEIGHT : 1620;
    stylePos = {
      left: "50%",
      top: frameBottomY + offsetY,
      transform: `translate(calc(-50% + ${offsetX}px), -100%)`,
    };
  } else if (anchor === "top-center") {
    stylePos = {
      left: "50%",
      top: 96 + offsetY,
      transform: `translate(calc(-50% + ${offsetX}px), 0)`,
    };
  } else if (anchor === "top-right") {
    stylePos = {
      right: 40 - offsetX,
      top: 96 + offsetY,
    };
  } else {
    stylePos = {
      right: 40 - offsetX,
      bottom: 240 - offsetY,
    };
  }

  return (
    <img
      src={resolveUrl(campaign.watermark.assetPath)}
      alt={`${campaign.name} watermark`}
      style={{
        position: "absolute",
        width: widthPx,
        height: "auto",
        opacity,
        zIndex: 35,
        pointerEvents: "none",
        ...stylePos,
      }}
    />
  );
};
