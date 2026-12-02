# ClipYuk Viral Retention & Campaign Curation Playbook

> **For the Antigravity Agent:** Read this playbook + the project's active `campaign.json` BEFORE writing `candidates.json` or `clips.json`. Every clip you output must be ready for 1-click rendering while obeying all campaign payout rules.

## 1. Moment Selection (Views-First Filter)
1. **Target Duration:** Aim for **15s to 40s** of main clip content (18s to 43s including the 3s outro). Single-joke / single-reaction clips dramatically outperform rambling 90s clips on TikTok/Reels completion rate.
2. **Trend & Meme Radar:** Prioritize moments that connect to:
   - Relatable Indonesian internet memes, public figures, or trending jokes (poses, outfits, slips of the tongue, copyright/dolar kuning panic, absurd NPC encounters).
   - High-contrast emotional shifts (confident brag -> instant fail/jumpscare/ragdoll within 5 seconds).
   - *Most Replayed* heatmap spikes combined with loud vocal reactions in the transcript.
3. **Clean Continuous Pacing (Avoid Choppy Micro-Cuts):** Prefer **one smooth continuous cut (`removeRanges: []`)** starting right on the setup phrase (`trimStartSec`) through the payoff (`trimEndSec`), matching viral Motion Klip reference clips. Only use `removeRanges` sparingly (at most 1-2 cuts) for multi-second dead air `> 3.5s` or mandatory profanity removal - NEVER chop a 20s clip into 6-8 frantic 1.5s fragments.

## 2. Layout & Framing Rules
- **Default for Gaming Streams (`meme-letterbox`):** Keep the 16:9 stream intact when both gameplay HUD/environment and bottom-corner facecam matter. Pair with:
  - `white-top-strip` hook for loud situational comedy (e.g., `"DETIK DETIK STRIMER KENA MENTAL"`).
  - `floating-meme` hook for short deadpan meme labels (e.g., `"verrel bramasta"`).
  - **No Double Subtitles:** In `meme-letterbox` when the game already shows subtitles/UI and a top hook carries the joke, set `captions.enabled: false` by default (still populate `captions.words` so the user can toggle them on in Studio if desired). Enable `captions.enabled: true` mainly on `split-gaming` or `talking-head` clips where spoken monologue is the centerpiece.
- **Dialogue / Story Moments (`split-gaming`):** Use when Windah's storytelling/monologue carries the clip and close-up facial expressions need top-screen dominance alongside `submagic-pop` word-by-word captions.
- **Action / Jumpscare Focus (`gameplay-pip`):** Use when vertical 9:16 gameplay detail is the star, keeping facecam in a clean bottom-left PiP card.

## 3. Mandatory Retention Choreography (Every 3-6 Seconds)
Every curated clip MUST include at least **2 retention events**:
- **`facecam-punch-in` keyframe:** Trigger for 1.5s-4.0s at the exact peak scream, laugh, song belt, or shocked stare so Windah's expression fills the frame, then snap back.
- **Meme / Chart `overlays`:** When a moment resembles a meme or references stream milestones (e.g., StreamCharts peak viewers), add an overlay entry:
  - If the image already exists in `data/assets/memes/` or `campaign.bonusAssets`, set `assetPath`.
  - Otherwise leave `assetPath: ""` and write a crystal-clear `placeholderPrompt` (e.g., `"Foto Verrel Bramasta pakai rompi taktis menunjuk ke bawah, opacity 0.45"`) so the user can attach it in 1 click inside the Studio Editor.
  - For ghost meme callbacks, set `opacity: 0.42` to `0.50`, `fadeInSec: 0.25`, `fadeOutSec: 0.35`, synced with `data/assets/sfx/vine-boom.wav`.
- **SFX Stingers:** Pair punch-ins or meme reveals with `vine-boom.wav` (volume `0.75`), transitions with `whoosh.wav` (`0.55`), realizations with `ding.wav` (`0.6`), or abrupt cutoffs with `record-scratch.wav` (`0.7`).

## 4. Safe-Zone, Caption & Timeline Coordinate Rules
- **Timeline Coordinates:** `captions.words` keep exact source-segment timestamps from `words.json` (Remotion remaps them automatically across `trimStartSec` and `removeRanges`). `hook`, `keyframes`, `overlays`, and `sfx` use **output clip seconds** (`0 .. outputDurationSec` after trims/cuts).
- Keep `captions.positionY` between `0.66` and `0.76` in `split-gaming` / `gameplay-pip` / `talking-head`, or `0.74` in `meme-letterbox` (below the 16:9 frame & watermark, above TikTok's bottom caption bar).
- Highlight 1-2 punch words per sentence (`emphasis: true`, color `#C8F542` or `#FACC15` or `#EF4444`).

## 5. Post Copy & Comment Bait Formula
- **`postCopy.caption`:** Short 1-line curiosity/relatable caption (under 90 chars).
- **`postCopy.commentBait`:** Specific question or playful provocation that triggers replies (e.g., `"Mirip berapa persen nih menurut kalian?"` or `"Detik 0:14 ekspresinya ga bisa bohong"`).
- **`postCopy.hashtags`:** Copy the campaign's `hashtags` array in **EXACT order** without rearranging or omitting mandatory tags.

## 6. Campaign Compliance Hard Gate
Before marking `compliance.passed = true`, verify:
1. Both **Gameplay** and **Streamer (Windah)** are clearly visible.
2. Clear value-added editing exists (hook + punch-in/overlay/captions/SFX; NEVER raw reupload).
3. Zero SARA, slurs, excessive profanity, brand-negative commentary, or deceptive out-of-context framing.
4. Watermark remains unobstructed and the 3-second campaign outro stays untouched at render time (`cleanConcat: true`).
