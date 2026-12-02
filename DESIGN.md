# ClipYuk Design Direction

## Identity & Purpose
ClipYuk is a local video clipping and compositing workstation for high-speed paid clipper campaigns. Its interface behaves like a broadcast replay room and NLE studio rather than a SaaS marketing site.

## Three Dials (antislop Part 3)
- **ENERGY: 2 (Balanced)** - Clear broadcast-monitor hierarchy without marketing theatrics.
- **RHYTHM: 2 (Consistent with functional breaks)** - Dense workspace panels paired with spacious 9:16 video monitor stages.
- **MOTION: 1 (Functional state transitions only)** - UI chrome stays still so the user's eye focuses strictly on live video playback inside the Remotion monitor.

## Palette & Contrast (WCAG AA Verified)
- **Canvas (`#0B0D11`)**: Deep neutral charcoal keeps peripheral glare low so 9:16 video color and black letterboxes read accurately.
- **Surface (`#131720`) & Elevated Surface (`#1B202D`)**: Subtle luminance steps separate tool panels, timeline tracks, and inspector cards without drop-shadow clutter.
- **Primary Text (`#F3F5F9`) & Secondary Text (`#A2ACBD`)**: High-contrast cool neutrals exceed 7:1 and 5.2:1 contrast on `#131720` for dense timestamp and transcript scanning.
- **Primary Accent (`#C8F542` Lime Volt with `#0B0D11` ink)**: Single high-visibility broadcast tally accent reserved strictly for primary actions (Render, Clip Live, Active Selection).
- **Semantic Signals**: `#F59E0B` (Amber) for gameplay crop / missing meme warning, `#38BDF8` (Cyan) for facecam crop, `#EF4444` (Red) for live buffer active / destructive states.

## Typography & Radius Decisions (R-31 One-Line Reasons)
- **Sans (`Plus Jakarta Sans` / system UI fallback)**: Clean Indonesian + English legibility at compact 12px-14px inspector sizes.
- **Mono (`JetBrains Mono` / tabular monospace)**: Used strictly for `MM:SS.ms` timecodes, frame counts, crop coordinates, and virality scores so digits never jitter during playback.
- **Border Radius (`6px` controls, `10px` panels, `0px` video canvas)**: Crisp technical radii distinguish interactive buttons from editing panels while keeping video frames razor-sharp.
- **Logo Treatment (R-23)**: Honest typographic wordmark `ClipYuk` in bold geometric sans with a functional `LOCAL STUDIO` status tag, avoiding invented vector logos.
- **Dark Fixed Theme Reason (R-21)**: Video color, caption stroke legibility, and 9:16 letterbox framing require a dark surround just like Premiere, DaVinci Resolve, and CapCut Desktop.
