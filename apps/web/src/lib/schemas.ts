import { z } from "zod";

export const ClipLayoutSchema = z.enum([
  "meme-letterbox",
  "split-gaming",
  "gameplay-pip",
  "talking-head",
]);
export type ClipLayout = z.infer<typeof ClipLayoutSchema>;

export const WatermarkAnchorSchema = z.enum([
  "frame-bottom-center",
  "top-center",
  "top-right",
  "bottom-right",
]);
export type WatermarkAnchor = z.infer<typeof WatermarkAnchorSchema>;

export const CampaignPresetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  defaultLayout: ClipLayoutSchema.default("meme-letterbox"),
  watermark: z.object({
    assetPath: z.string().default(""),
    anchor: WatermarkAnchorSchema.default("frame-bottom-center"),
    offsetX: z.number().default(0),
    offsetY: z.number().default(0),
    scale: z.number().min(0.05).max(1.5).default(0.48),
    opacity: z.number().min(0).max(1).default(0.95),
  }),
  outro: z.object({
    assetPath: z.string().default(""),
    cleanConcat: z.boolean().default(true),
  }),
  hashtags: z.array(z.string()).default([]),
  rules: z.array(z.string()).default([]),
  bonusAssets: z.array(z.string()).default([]),
});
export type CampaignPreset = z.infer<typeof CampaignPresetSchema>;

export const ProjectTypeSchema = z.enum(["youtube-vod", "youtube-live", "local-file"]);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const CropRectSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0.02).max(1),
  h: z.number().min(0.02).max(1),
});
export type CropRect = z.infer<typeof CropRectSchema>;

export const CropConfigSchema = z.object({
  facecam: CropRectSchema,
  gameplay: CropRectSchema,
});
export type CropConfig = z.infer<typeof CropConfigSchema>;

export const DEFAULT_CROP_CONFIG: CropConfig = {
  facecam: { x: 0.72, y: 0.64, w: 0.27, h: 0.34 },
  gameplay: { x: 0.0, y: 0.0, w: 1.0, h: 1.0 },
};

export const ProjectSourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  type: ProjectTypeSchema,
  campaignId: z.string().default("windah-gtavi-motionklip"),
  createdAt: z.string(),
  sourceUrl: z.string().optional(),
  localPath: z.string().optional(),
  videoId: z.string().optional(),
  uploader: z.string().optional(),
  durationSec: z.number().default(0),
  width: z.number().optional(),
  height: z.number().optional(),
  thumbnailUrl: z.string().optional(),
  transcriptSource: z.enum(["youtube", "whisper", "none"]).optional(),
  fallbackRequired: z.boolean().optional(),
  needsTimeRange: z.boolean().optional(),
  defaultCrop: CropConfigSchema.default(DEFAULT_CROP_CONFIG),
});
export type ProjectSource = z.infer<typeof ProjectSourceSchema>;

export const CandidateWindowSchema = z.object({
  id: z.string().min(1),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  reason: z.string().optional(),
});
export type CandidateWindow = z.infer<typeof CandidateWindowSchema>;

export const CandidatesFileSchema = z.object({
  candidates: z.array(CandidateWindowSchema).default([]),
});
export type CandidatesFile = z.infer<typeof CandidatesFileSchema>;

export const HookStyleSchema = z.enum(["white-top-strip", "floating-meme", "bold-pill"]);
export type HookStyle = z.infer<typeof HookStyleSchema>;

export const HookConfigSchema = z.object({
  enabled: z.boolean().default(true),
  style: HookStyleSchema.default("white-top-strip"),
  text: z.string().default(""),
  startSec: z.number().min(0).default(0),
  endSec: z.number().min(0).default(5),
});
export type HookConfig = z.infer<typeof HookConfigSchema>;

export const CaptionPresetSchema = z.enum([
  "submagic-pop",
  "hormozi-bold",
  "glow-trend",
  "clean-minimal",
]);
export type CaptionPreset = z.infer<typeof CaptionPresetSchema>;

export const WordTokenSchema = z.object({
  text: z.string(),
  start: z.number().min(0),
  end: z.number().min(0),
  emphasis: z.boolean().default(false),
  color: z.string().optional(),
  emoji: z.string().optional(),
});
export type WordToken = z.infer<typeof WordTokenSchema>;

export const CaptionsConfigSchema = z.object({
  enabled: z.boolean().default(true),
  preset: CaptionPresetSchema.default("submagic-pop"),
  positionY: z.number().min(0.1).max(0.92).default(0.74),
  words: z.array(WordTokenSchema).default([]),
});
export type CaptionsConfig = z.infer<typeof CaptionsConfigSchema>;

export const MotionKeyframeTypeSchema = z.enum([
  "facecam-punch-in",
  "zoom-in",
  "shake",
  "beat-flash",
]);
export type MotionKeyframeType = z.infer<typeof MotionKeyframeTypeSchema>;

export const MotionKeyframeSchema = z.object({
  id: z.string().min(1),
  type: MotionKeyframeTypeSchema,
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  intensity: z.number().min(0).max(2).default(1),
});
export type MotionKeyframe = z.infer<typeof MotionKeyframeSchema>;

export const OverlayAnimationSchema = z.enum(["none", "fade", "pop", "slide-up"]);
export type OverlayAnimation = z.infer<typeof OverlayAnimationSchema>;

export const OverlayItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().default("Meme Overlay"),
  kind: z.enum(["image", "gif"]).default("image"),
  assetPath: z.string().default(""),
  placeholderPrompt: z.string().optional(),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  x: z.number().min(0).max(1).default(0.5),
  y: z.number().min(0).max(1).default(0.45),
  width: z.number().min(0.05).max(1).default(0.45),
  opacity: z.number().min(0).max(1).default(1),
  fadeInSec: z.number().min(0).max(5).default(0.2),
  fadeOutSec: z.number().min(0).max(5).default(0.25),
  animation: OverlayAnimationSchema.default("fade"),
});
export type OverlayItem = z.infer<typeof OverlayItemSchema>;

export const SfxCueSchema = z.object({
  id: z.string().min(1),
  assetPath: z.string().min(1),
  startSec: z.number().min(0),
  volume: z.number().min(0).max(2).default(0.8),
});
export type SfxCue = z.infer<typeof SfxCueSchema>;

export const BgmConfigSchema = z.object({
  assetPath: z.string().default(""),
  volume: z.number().min(0).max(1.5).default(0.22),
  duckingDb: z.number().min(-36).max(0).default(-12),
});
export type BgmConfig = z.infer<typeof BgmConfigSchema>;

export const PostCopySchema = z.object({
  caption: z.string().default(""),
  commentBait: z.string().default(""),
  hashtags: z.array(z.string()).default([]),
});
export type PostCopy = z.infer<typeof PostCopySchema>;

export const WatermarkOverrideSchema = z
  .object({
    enabled: z.boolean().default(true),
    anchor: WatermarkAnchorSchema.optional(),
    offsetX: z.number().optional(),
    offsetY: z.number().optional(),
    scale: z.number().min(0.05).max(1.5).optional(),
    opacity: z.number().min(0).max(1).optional(),
  })
  .optional();

export const ClipPlanSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(["draft", "approved", "rendered"]).default("draft"),
  outputPath: z.string().optional(),
  viralityScore: z.object({
    total: z.number().min(0).max(100).default(80),
    hook: z.number().min(0).max(100).default(80),
    pacing: z.number().min(0).max(100).default(80),
    memePotential: z.number().min(0).max(100).default(80),
    reasoning: z.string().default(""),
  }),
  compliance: z.object({
    passed: z.boolean().default(true),
    notes: z.array(z.string()).default([]),
  }),
  segmentPath: z.string().min(1),
  trimStartSec: z.number().min(0).default(0),
  trimEndSec: z.number().min(0.1),
  removeRanges: z
    .array(z.object({ start: z.number().min(0), end: z.number().min(0) }))
    .default([]),
  layout: ClipLayoutSchema.default("meme-letterbox"),
  crop: CropConfigSchema.default(DEFAULT_CROP_CONFIG),
  hook: HookConfigSchema,
  captions: CaptionsConfigSchema,
  keyframes: z.array(MotionKeyframeSchema).default([]),
  overlays: z.array(OverlayItemSchema).default([]),
  sfx: z.array(SfxCueSchema).default([]),
  bgm: BgmConfigSchema.default({ assetPath: "", volume: 0.22, duckingDb: -12 }),
  watermarkOverride: WatermarkOverrideSchema,
  includeOutro: z.boolean().default(true),
  postCopy: PostCopySchema,
});
export type ClipPlan = z.infer<typeof ClipPlanSchema>;

export const ProjectClipsFileSchema = z.object({
  projectId: z.string().min(1),
  defaultCrop: CropConfigSchema.default(DEFAULT_CROP_CONFIG),
  clips: z.array(ClipPlanSchema).default([]),
});
export type ProjectClipsFile = z.infer<typeof ProjectClipsFileSchema>;

export const LiveStateSchema = z.object({
  status: z.enum(["idle", "running", "stopped"]),
  sourceUrl: z.string().optional(),
  startedAt: z.string().optional(),
  updatedAt: z.string().optional(),
  workerPid: z.number().optional(),
  ffmpegPid: z.number().optional(),
  segmentCount: z.number().default(0),
  bufferedSec: z.number().default(0),
  diskBytes: z.number().default(0),
  error: z.string().optional(),
});
export type LiveState = z.infer<typeof LiveStateSchema>;

export const RenderJobSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  clipId: z.string(),
  clipTitle: z.string(),
  status: z.enum(["queued", "rendering", "concat-outro", "done", "failed", "cancelled"]),
  progress: z.number().min(0).max(1),
  outputPath: z.string().optional(),
  error: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RenderJob = z.infer<typeof RenderJobSchema>;
