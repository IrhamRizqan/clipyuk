# ClipYuk — Local AI Video Clipper Studio Design

**Date:** 2026-12-02  
**Workspace:** `clipyuk.my.id`  
**Status:** Ready for User Approval

---

## 1. Intent & Why

**ClipYuk** is a personal, local-first AI video clipping studio website built to combine the best clipping and retention-editing features of OpusClip, Vizard.ai, WayinVideo, Submagic, and Klap—tailored specifically to earn **high views** for **paid clipper campaigns** (starting with Motion Klip's *Windah Basudara — GTA VI* campaign paying Rp 30,000 per 5,000 views up to 50,000 views/video across TikTok, Instagram Reels, YouTube Shorts, X, and Threads, and reusable for future campaigns).

Three core principles define the product:

1. **Zero LLM API Key Cost (Agent-as-Brain):** The user will not configure or pay for external LLM API keys. Instead, the Antigravity Agent working in this workspace serves as the AI curator, viral/meme strategist, compliance reviewer, and edit-plan author by reading and writing structured local project files. The user's local machine handles media fetching, local transcription, live preview, and final MP4 rendering.
2. **Views-First Editing by Default:** The user does not want to master viral editing theory manually. Every clip curated by the Agent arrives in the Studio Editor already styled with proven high-retention hooks, pacing cuts, meme/reaction effects, captions, and campaign compliance assets—ready to 1-click render, while still offering full panel controls for manual tweaking.
3. **Speed-to-FYP Advantage (Live + VOD):** Being first to post a viral Windah moment *while the livestream is still running* captures views before hundreds of competing clippers upload. ClipYuk supports both fast VOD scanning and a lightweight **Live Buffer Mode** with 1-click instant clipping.

---

## 2. Insights from Reference Viral Clips (Motion Klip / Windah Meta)

Analysis of 4 real high-performing reference clips supplied by the user revealed critical patterns that generic Western clippers miss:

1. **Short, Single-Punch Meme Duration (15–35s total including 3s outro):** Viral clips lock onto one sharp comedic/relatable moment tied to current Indonesian memes or hot issues (e.g., *"verrel bramasta"* tactical vest pose, *"STRIMER TAKUT DOLAR KUNING 😂"* singing parody) rather than long rambling segments.
2. **Full 16:9 Letterbox in 9:16 is a Primary Gaming Format:** Keeping the full 16:9 gameplay+facecam frame centered inside 9:16 black bars preserves all GTA VI visuals and Windah's bottom-right facecam without awkward cropping. Viral text sits either in a **clean white top banner strip** (bold uppercase black text + emoji) or as **floating centered meme text** over the gameplay.
3. **Facecam Punch-In Cuts & Ghost Meme Overlays Drive Retention:**
   - During peak screaming/singing/laughing moments, editors execute an instant **full-width punch-in zoom onto Windah's facecam**, then snap back to normal 16:9 gameplay.
   - For meme callbacks (e.g., Windah squatting/pointing like Verrel Bramasta), editors zoom onto Windah and fade in a **semi-transparent (~40–50% opacity) reference meme image overlay** synced with a **Vine Boom SFX** and subtle comedic BGM.
4. **Strict Campaign Compliance Layout:**
   - The **Motion Klip horizontal watermark bar** sits cleanly at the bottom edge of the 16:9 frame (or top center in full-frame edits) without colliding with platform UI.
   - Every clip ends with a **mandatory 3-second campaign outro video** appended cleanly with **zero editing effects, filters, zooms, or caption bleed**.
   - Captions and hashtags must strictly follow campaign rules (exact hashtag order, value-added editing—no raw reuploads, no SARA/profanity/brand-negative framing).

---

## 3. Goals, Non-Goals, and Anti-Goals

### Goals (v1)
- **Live Buffer Clipping Mode (YouTube Live):** Paste an active YouTube live stream URL and start a lightweight zero-re-encode rolling ring buffer (keeping the last ~10 minutes in 10s chunks). Click **"Clip Last 30s / 60s / 90s"** at any funny moment to save an MP4 segment in ~2 seconds, immediately transcribe it locally with `faster-whisper`, extract a contact sheet, let the Agent style it, and render while the stream is still live.
- **Fast Two-Stage VOD Ingest (3–6+ hour streams):** Scan YouTube VOD URLs in seconds via metadata + captions + *Most Replayed* heatmap before downloading only Agent-selected segments; also support local MP4 files.
- **Agent-Driven Viral Curation & Compliance:** Structured local file bridge (`data/projects/<id>/`) + persistent `playbook/viral-playbook.md` so the Agent consistently outputs ready-to-render viral clip plans with Virality Score breakdowns and campaign compliance checks.
- **Multi-Campaign Preset Manager:** Switchable profiles per campaign storing mandatory watermark asset & placement, mandatory 3s clean outro asset, exact-order hashtags, campaign rules checklist, and campaign bonus graphics (e.g., StreamCharts watchtime PNGs).
- **4 Single-Source Viral Layout Presets (v1):**
  1. `meme-letterbox` — 9:16 black bars + centered 16:9 stream + white top caption strip or floating meme text + Facecam Punch-In Cut keyframes.
  2. `split-gaming` — 9:16 vertical split (top facecam crop + bottom gameplay crop) + Submagic word-by-word animated captions.
  3. `gameplay-pip` — Full-frame 9:16 zoomed gameplay crop from the same stream with cropped facecam PiP overlay + beat flash/zoom + glow captions.
  4. `talking-head` — 9:16 single-frame focus with dynamic zoom, jump-cuts, Submagic captions, and image/chart overlays (for non-gaming campaigns).
- **Single-Video + Image/GIF Overlays (v1):** Support static images (`PNG`/`JPG`/`WebP`) and silent looping `GIF` overlays (meme ghost fades, StreamCharts cards, reaction stickers) with configurable position, scale, opacity, fade in/out, and entrance animation over a single source video segment.
- **Panel-Driven Studio Editor with Visual Timeline (WYSIWYG):**
  - Direct drag-and-resize on the canvas for the **Facecam & Gameplay Crop Configurator** (set once per project, overridable per clip).
  - Live 9:16 `@remotion/player` preview with toggleable **TikTok / IG Reels / YT Shorts Safe-Zone Overlay**.
  - Visual multi-track timeline (click-to-seek, trim start/end, click any hook/punch-in/overlay/SFX block to select it).
  - Left-panel tabbed controls & sliders for editing transcript/captions (word highlights, emojis, style presets), hook banner, layout, overlay timing/position/opacity (with 1-click drop/attach on Agent meme placeholder slots), punch-in/zoom/shake/flash keyframes, SFX & BGM with ducking, watermark override, and 1-click Copy Panel (viral caption + comment bait + exact ordered hashtags).
- **Reliable Local Batch Render Queue:** Render 1080×1920 MP4 clips sequentially with live progress, automatic clean concatenation of the 3-second campaign outro, and direct export folder access.

### Non-Goals (Deferred to v1.5 / v2)
- **No external secondary video overlays or multi-video crossovers in v1** (e.g., compositing Windah's facecam over a separate RDR2/TikTok clip or inserting video B-roll cutaways — deferred to v2).
- **No Live Chat Hype Radar / automated chat-spike bookmarking in v1** (deferred to v1.5; v1 Live Mode focuses on reliable Rolling Buffer + 1-click instant clip button).
- **No CapCut-style full canvas drag-and-resize / draggable multi-track timeline NLE in v1** (panel-driven editing + visual crop box only).
- No user accounts, authentication, multi-user workspaces, or subscription/credit billing (strictly single-user local studio).
- No external LLM API keys or cloud SaaS hosting.
- No direct social media API auto-posting/scheduling (user uploads rendered MP4s and pastes copied captions manually).

### Anti-Goals (Failure Conditions)
- **Corrupting the Mandatory Outro:** Any subtitle, zoom, color filter, or watermark bleeding onto the 3-second campaign outro disqualifies payout.
- **Full-VOD Bottleneck:** Requiring a full 5-hour 1080p download + full-length CPU Whisper transcription before the user/Agent can pick clips is unacceptable on this hardware.
- **Preview-to-Render Mismatch:** If the Studio Editor preview looks noticeably different from the rendered MP4, manual tweaking becomes guesswork.
- **Raw / Unedited Output:** Clips lacking clear value-added editing (hook, captions/meme framing, punch-in/overlay/SFX) violate campaign rules and fail to earn views.
- **Live Buffer Bloat:** Live Buffer Mode must never silently fill the user's disk or peg CPU/RAM while watching a multi-hour stream.

---

## 4. Constraints (Target Local Machine)

- **OS:** Windows (PowerShell).
- **Available Runtimes:** Node.js and Python 3.11 are already installed.
- **Hardware:** ~16 GB RAM (13.8 GB usable), **AMD Radeon 780M integrated GPU** (no NVIDIA CUDA).
- **Tools to Install During Setup:** `FFmpeg` (with `libx264` and optional AMD `h264_amf` support), `yt-dlp`, and Python `faster-whisper` running `int8` quantization on CPU (only on short selected clips, keeping transcription to ~5–15 seconds per clip).
- **Memory Discipline:** Because RAM is 16 GB shared with the iGPU, rendering must run **sequentially (1 render job at a time)** with controlled Remotion browser concurrency, and Live Buffer Mode uses FFmpeg stream-copy (`-c copy`) with automatic ring-buffer pruning.

---

## 5. Approaches Considered & Chosen

### Approach A — Remotion Studio Engine (`Next.js` + `Remotion` + `Python Media Worker`) *(Selected)*
- **Architecture:** A local Next.js web app embeds `@remotion/player` for the Studio Editor's live preview and executes `@remotion/renderer` on the local Node backend to render the exact same React/CSS composition into MP4. A Python worker (`yt-dlp` + `faster-whisper` + `FFmpeg`) handles YouTube live buffering, fast VOD scanning, targeted segment downloading, word-level transcription, contact-sheet frame extraction, and final clean outro concatenation.
- **Trade-offs:**
  - *Pros:* 100% WYSIWYG parity between preview and final MP4; effortless support for Submagic spring-animated word captions, color emojis, white meme strips, semi-transparent ghost meme fades, facecam punch-ins, and future viral templates.
  - *Cons:* Rendering takes ~30–70 seconds per 30–45s clip on AMD 780M CPU/iGPU (mitigated by sequential background Render Queue).

### Approach B — Pure FFmpeg / ASS Subtitle Speed Engine (`Next.js` + `FFmpeg/ASS` + `Python Media Worker`) *(Rejected)*
- **Architecture:** Browser preview in HTML5/CSS, compiled to a complex FFmpeg filtergraph + `.ass` subtitle file and encoded via AMD `h264_amf`.
- **Trade-offs:**
  - *Pros:* Very fast render (~5–15s per clip), lower RAM footprint.
  - *Cons:* `.ass` subtitles cannot cleanly reproduce modern Submagic spring animations, crisp color emojis, or layered meme UI cards; high risk of visual mismatch between preview and rendered MP4.

**Why Approach A Won:** For paid clipper campaigns, **views per video** and passing *"must have value-added editing"* rules matter far more than shaving 30 seconds off render time. Approach A guarantees visual quality parity with top viral clippers while keeping batch rendering hands-off via a queue.

---

## 6. System Architecture & Workflows

```
┌────────────────────────────────────────────────────────────────────────┐
│                       ClipYuk Local Studio (localhost)                 │
│  Next.js Web UI + @remotion/player (Panel Studio, Live Clip & Queue)   │
└───────────────────────────────┬────────────────────────────────────────┘
                                │ REST API + Live File Watcher / Polling
┌───────────────────────────────▼────────────────────────────────────────┐
│                      Local Node Backend & Renderer                     │
│  • Project / Campaign / Asset CRUD (reads/writes local `data/`)        │
│  • Manages Live Buffer daemon + Python Media Worker jobs               │
│  • Sequential Render Queue: @remotion/renderer -> FFmpeg clean outro   │
└──────────────┬─────────────────────────────────────────┬───────────────┘
               │ reads/writes `data/projects/<id>/`      │ invokes CLI
┌──────────────▼───────────────┐           ┌─────────────▼───────────────┐
│   Antigravity Agent (Brain)  │           │    Python Media Worker      │
│  • Zero API keys             │           │  • Live HLS ring-buffer     │
│  • Reads transcript, heatmap │           │    (-c copy, auto-prune)    │
│    & contact-sheet frames    │           │  • yt-dlp VOD fast scan     │
│  • Applies Viral Playbook &  │           │  • yt-dlp section download  │
│    Campaign Rules            │           │  • faster-whisper (int8 CPU)│
│  • Writes `candidates.json`  │           │  • Contact-sheet frame dump │
│    and `clips.json`          │           │  • FFmpeg clean outro concat│
└──────────────────────────────┘           └─────────────────────────────┘
```

### Workflow 1 — Live Stream Clipping (While Stream is Active)
1. User selects active campaign (e.g., `windah-gtavi-motionklip`), pastes the active YouTube Live URL, and clicks **Start Live Watch**.
2. Python worker resolves the best 1080p/720p HLS stream URL via `yt-dlp -g` and starts an `FFmpeg -c copy -f segment -segment_time 10` rolling ring buffer inside `data/projects/<liveProjectId>/live-buffer/`, automatically deleting segments older than 10 minutes (bounded disk usage, negligible CPU).
3. When a funny/viral moment happens on stream, user clicks **"Clip Last 30s" / "60s" / "90s"** (with an optional quick note like *"pose mirip verrel"*).
4. Worker concatenates the matching ring segments via FFmpeg `-c copy` (~2s) into `segments/<clipId>/clip.mp4`, runs local `faster-whisper` (~8s) for `words.json`, and generates `contact-sheet.jpg`.
5. User triggers Agent (1-click **"Copy Agent Prompt"**) → Agent inspects `words.json` + `contact-sheet.jpg` + user note + `playbook/viral-playbook.md` + `campaign.json` and writes the styled clip entry to `clips.json`.
6. Studio UI auto-updates → user previews, drops a meme image if suggested, clicks **Render**, and uploads while the stream is still live.

### Workflow 2 — Long YouTube VOD Clipping (3–6+ hours)
1. **Stage 1 (Fast Scan, ~5–15s):** User pastes YouTube VOD URL. Worker runs `yt-dlp` metadata-only scan to save `source.json`, YouTube captions (`scan-transcript.json`), and `heatmap.json` (*Most Replayed* peaks). No multi-GB full download occurs.
2. **Stage 2 (Agent Candidate Hunt → Targeted Fetch):** User triggers Agent → Agent scans `scan-transcript.json` + `heatmap.json` + `playbook/viral-playbook.md` and writes 5–15 candidate windows to `candidates.json`. Worker downloads **only** those short segments (±5s buffer) via `yt-dlp --download-sections`, runs `faster-whisper` (`int8` CPU) for word-level `words.json`, and creates `contact-sheet.jpg` per segment.
3. **Stage 3 (Agent Viral Edit Plan):** Agent inspects each segment's `words.json` + contact sheet + campaign rules, filters compliance risks, detects facecam coordinates, and writes ready-to-render clip specs into `clips.json`.
4. **Stage 4 (Studio Review & Batch Render):** User sets/verifies global Facecam & Gameplay crop visually, attaches any suggested meme PNGs, optionally tweaks via Left Panel, and clicks **Render** / **Render Selected**.

### Workflow 3 — Local MP4 File Ingest *(Builder Call: Settled for 16 GB RAM / CPU)*
- **Files ≤ 20 minutes:** Worker probes metadata (`ffprobe`), generates a contact sheet, and runs `faster-whisper` directly on the file so the Agent can curate clips normally.
- **Files > 20 minutes:** To prevent multi-hour CPU Whisper lockups on 16 GB RAM, the Studio UI presents a **Time-Range Picker** (plus a fast FFmpeg audio-loudness peak helper that scans the whole file in ~10s without Whisper to highlight screams/laughs!). FFmpeg slices the user's chosen time window(s) and runs `faster-whisper` only on those slices.

---

## 7. Data Layout & Core Contracts

### Workspace Directory Structure
```text
clipyuk.my.id/
├── apps/web/                    # Next.js App Router + Remotion compositions & API routes
├── worker/                      # Python CLI media pipeline (live, scan, fetch, transcribe, concat)
├── playbook/
│   ├── viral-playbook.md        # Persistent Indonesian gaming/meme viral strategy & compliance rules
│   └── reference-notes.md       # Structured breakdown of user's reference viral clips
├── data/                        # Local persistent storage (gitignored except starter assets)
│   ├── campaigns/
│   │   └── windah-gtavi-motionklip/
│   │       ├── campaign.json
│   │       └── assets/          # watermark.png, outro.mp4, bonus charts
│   ├── assets/
│   │   ├── sfx/                 # Starter SFX pack (vine-boom, bruh, whoosh, pop, etc.) + custom uploads
│   │   ├── bgm/                 # Background tracks + custom uploads
│   │   └── memes/               # User's reusable meme PNGs/JPGs/WebPs/GIFs
│   └── projects/
│       └── <projectId>/
│           ├── source.json      # type: "youtube-vod" | "youtube-live" | "local-file"
│           ├── scan-transcript.json
│           ├── heatmap.json
│           ├── candidates.json
│           ├── clips.json       # Source of truth shared by Agent and Studio Editor
│           ├── live-buffer/     # Temporary rolling 10s HLS segments (auto-pruned)
│           ├── segments/<clipId>/
│           │   ├── clip.mp4
│           │   ├── words.json
│           │   └── contact-sheet.jpg
│           └── exports/         # Final rendered MP4s
└── docs/superpowers/specs/
```

### Campaign Preset Contract (`campaign.json`)
```json
{
  "id": "windah-gtavi-motionklip",
  "name": "Windah GTA VI — Motion Klip",
  "defaultLayout": "meme-letterbox",
  "watermark": {
    "assetPath": "data/campaigns/windah-gtavi-motionklip/assets/watermark.png",
    "anchor": "frame-bottom-center",
    "offsetX": 0,
    "offsetY": 0,
    "scale": 0.48,
    "opacity": 0.95
  },
  "outro": {
    "assetPath": "data/campaigns/windah-gtavi-motionklip/assets/outro.mp4",
    "cleanConcat": true
  },
  "hashtags": [
    "#windahbasudara",
    "#GTAVI",
    "#windahGTAVI",
    "#motionklip",
    "#ezklip"
  ],
  "rules": [
    "Must show Windah Basudara playing GTA VI (Gameplay + Facecam visible)",
    "Mandatory watermark applied according to placement guide",
    "Mandatory 3-second outro appended cleanly at the end with NO filters/effects",
    "Must include value-added editing (no raw reupload)",
    "No SARA, excessive profanity, negative brand narratives, or misleading context"
  ],
  "bonusAssets": []
}
```

### Clip Edit Plan Contract (`clips.json`)
Each clip entry in `clips.json` models a **single video source segment** plus image/GIF overlays and audio layers:
- **Identity & Curation:** `id`, `title`, `status` (`draft` | `approved` | `rendered`), `viralityScore` (`total`, `hook`, `pacing`, `memePotential`, `reasoning`), `compliance` (`passed`, `notes[]`).
- **Source & Cuts:** `segmentPath`, `trimStartSec`, `trimEndSec`, `removeRanges: [{ start, end }]` (for silence / dead-air jump cuts).
- **Layout & Crops:** `layout` (`meme-letterbox` | `split-gaming` | `gameplay-pip` | `talking-head`), `crop` (`facecam: { x, y, w, h }`, `gameplay: { x, y, w, h }` in normalized `0..1` source coordinates, inherited from project default and overridable per clip).
- **Hook Layer:** `hook: { enabled, style: "white-top-strip" | "floating-meme" | "bold-pill", text, startSec, endSec }`.
- **Captions Layer:** `captions: { enabled, preset: "submagic-pop" | "hormozi-bold" | "glow-trend" | "clean-minimal", positionY, words: [{ text, start, end, emphasis, color, emoji }] }`.
- **Motion Keyframes:** `keyframes: [{ id, type: "facecam-punch-in" | "zoom-in" | "shake" | "beat-flash", startSec, endSec, intensity }]`.
- **Image/GIF Overlays (v1):** `overlays: [{ id, label, kind: "image" | "gif", assetPath, placeholderPrompt, startSec, endSec, x, y, width, opacity, fadeInSec, fadeOutSec, animation: "none" | "fade" | "pop" | "slide-up" }]` *(When `assetPath` is empty and `placeholderPrompt` is set—e.g. "Foto Verrel Bramasta pakai rompi nunjuk"—the Studio Editor highlights a 1-click upload/pick slot.)*
- **Audio Layers:** `sfx: [{ id, assetPath, startSec, volume }]`, `bgm: { assetPath, volume, duckingDb }`.
- **Ready-to-Post Metadata:** `postCopy: { caption, commentBait, hashtags }`.

### Clean Outro Concatenation Specification *(Builder Call)*
To guarantee zero violation of Motion Klip's *"jangan kasih editing effect/filter pada outro 3 detik"* rule:
1. Remotion renders **only** the main edited clip (with all hooks, captions, zooms, image/GIF overlays, SFX/BGM, and watermark) to `temp_main.mp4` at `1080×1920`, `30fps`, `yuv420p`, `AAC 48kHz stereo`.
2. If the active campaign has an `outro.assetPath`, the Python worker runs a dedicated FFmpeg concat step that:
   - Conforms the outro **only** for resolution/SAR/fps/audio-channel compatibility (`1080×1920`, `30fps`, `48kHz stereo`, with zero color filters, overlays, captions, or audio ducking and preserving full original duration), and
   - Concatenates `temp_main.mp4` + conformed `outro.mp4` into `exports/<clipId>_<slug>.mp4`.

---

## 8. Studio Editor UX (Key Screens)

1. **Dashboard / Projects:** Choose mode (**YouTube VOD**, **YouTube Live Watch**, or **Local Video File**), select active Campaign Preset, see project status (`Live Buffering` / `Scanned` → `Candidates Ready` → `Curated` → `Rendered`), and 1-click **"Copy Agent Prompt"** to hand off to the Agent.
2. **Live Watch Control Bar (for Live Projects):** Shows buffer health (elapsed buffer duration, active segment count, disk usage), optional quick note input, and 1-click buttons: **"Clip Last 30s"**, **"Clip Last 60s"**, **"Clip Last 90s"**, plus **"Stop Live Watch"**.
3. **Campaigns & Asset Library:** Manage campaigns (watermark, 3s outro, ordered hashtags, rules) and reusable asset pools (Memes/Charts PNG/GIF, SFX, BGM).
4. **Project Clip List + Visual Crop Configurator:**
   - Top expandable visual tool: Drag-and-resize Windah's **Facecam** & **Gameplay** crop boxes directly on a real source frame once (applied to all clips in the project).
   - Ranked list of Agent-curated clips showing Virality Score breakdown, compliance badge, hook preview, duration, and quick actions (`Edit in Studio`, `Queue Render`, `Copy Post Text`).
5. **Clip Studio Editor (Panel-Driven 3-Region Layout):**
   - **Left Panel (Tabs & Sliders):**
     - *Transcript & Captions:* Text-based word editing, toggle word emphasis/color/emoji, caption preset & Y-position slider.
     - *Hook & Layout:* Switch among the 4 layouts, edit hook banner style/text/timing.
     - *Memes & Effects:* Image/GIF overlay list (with 1-click attach for Agent meme placeholders + X/Y/Width/Opacity/Fade sliders), Punch-In/Zoom/Shake/Flash keyframe list, SFX cues & BGM track/ducking sliders.
     - *Campaign & Post Copy:* Watermark placement override, outro toggle, 1-click copy viral caption + comment bait + ordered hashtags.
   - **Center Panel:** Live WYSIWYG `@remotion/player` 9:16 preview with play/pause, frame scrub, and **TikTok / IG Reels Safe-Zone Overlay** toggle.
   - **Bottom Panel (Visual Timeline):** Read-friendly multi-track timeline showing video trim/jump-cut ranges, Hook bar, Punch-In/Zoom markers, Overlay blocks, and SFX cues. Click anywhere to seek; click any item to focus its controls in the Left Panel; adjust clip trim start/end cleanly.
6. **Render Queue Drawer:** Live progress bar per clip, sequential execution status, rendered preview playback, and "Open Exports Folder" button.

---

## 9. Decisions Summary

### Decided by User
- Personal local workstation first (no SaaS auth/billing).
- Zero external LLM API keys — Antigravity Agent handles all AI curation, viral strategy, and compliance checking.
- Primary immediate target: Windah Basudara GTA VI (Motion Klip campaign rules) + reusable for future campaigns.
- **Approach A:** Next.js + Remotion Studio Engine + Python Media Worker.
- **Live Clipping Mode in v1:** Rolling Live Buffer + 1-click "Clip Last 30/60/90s" button (Live Chat Hype Radar deferred to v1.5).
- **Overlays in v1:** Single VOD/Live segment + Image/GIF overlays (external multi-video crossover / video B-roll deferred to v2).
- **Editor Style in v1:** Panel-driven Studio Editor + visual multi-track timeline (direct canvas drag-resize dedicated to Facecam/Gameplay Crop Configurator).

### Calls Made by Designer (Reviewable)
- **Local MP4s > 20 minutes:** Handled via a Time-Range Picker + fast FFmpeg audio-loudness peak helper (~10s scan without Whisper) rather than full-file CPU Whisper chunking, keeping 16 GB RAM responsive.
- **Render output spec & concurrency:** `1080×1920`, `30fps` default, sequential 1-clip-at-a-time render queue, with FFmpeg normalizing & clean-concatenating the mandatory 3s outro after Remotion finishes.
- **Live Buffer cap:** 10-second rolling segments capped at the last 10 minutes (auto-pruned) using zero-re-encode FFmpeg `-c copy`.

### Left to the Builder
- Exact Next.js folder layout, state management, and dark studio UI design tokens.
- Remotion Chromium concurrency and FFmpeg encoding flags (`libx264` vs AMD `h264_amf`) tuned safely for 16 GB RAM / Radeon 780M.
- Starter built-in SFX pack generation/bundling (user can drop any custom MP3/WAV into `data/assets/sfx/`).
- Live sync transport (SSE vs short-interval polling) when the Agent updates `clips.json`.
- Graceful fallback when a YouTube VOD has no auto-captions (download low-bitrate audio-only stream for fast scan or fall back to time-range selection).
