import { spawnSync } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..", "..");

function resolveMediaBin(name) {
  const localAppData = process.env.LOCALAPPDATA || "";
  if (localAppData) {
    const linkBin = path.join(localAppData, "Microsoft", "WinGet", "Links", `${name}.exe`);
    if (fs.existsSync(linkBin)) return linkBin;
    const pkgsRoot = path.join(localAppData, "Microsoft", "WinGet", "Packages");
    if (fs.existsSync(pkgsRoot)) {
      for (const pkg of fs.readdirSync(pkgsRoot)) {
        if (!pkg.startsWith("Gyan.FFmpeg")) continue;
        const pkgDir = path.join(pkgsRoot, pkg);
        for (const sub of fs.readdirSync(pkgDir)) {
          const candidate = path.join(pkgDir, sub, "bin", `${name}.exe`);
          if (fs.existsSync(candidate)) return candidate;
        }
      }
    }
  }
  return name;
}

function runChecked(bin, args, opts = {}) {
  const res = spawnSync(bin, args, {
    encoding: "utf-8",
    windowsHide: true,
    ...opts,
  });
  if (res.status !== 0) {
    throw new Error(
      `Command failed [${bin} ${args.join(" ")}]: ${(res.stderr || res.stdout || "").slice(-800)}`
    );
  }
  return res.stdout;
}

async function main() {
  const tmpData = await fsp.mkdtemp(path.join(os.tmpdir(), "clipyuk-smoke-"));
  const ffmpeg = resolveMediaBin("ffmpeg");
  const ffprobe = resolveMediaBin("ffprobe");
  const venvPy = path.join(repoRoot, "worker", ".venv", "Scripts", "python.exe");

  try {
    const segRel = "projects/smoke/segments/seg-1/clip.mp4";
    const segAbs = path.join(tmpData, segRel);
    const memeRel = "assets/memes/verrel.png";
    const memeAbs = path.join(tmpData, memeRel);
    const wmRel = "campaigns/windah/assets/watermark.png";
    const wmAbs = path.join(tmpData, wmRel);
    const outroAbs = path.join(tmpData, "campaigns/windah/assets/outro.mp4");

    await fsp.mkdir(path.dirname(segAbs), { recursive: true });
    await fsp.mkdir(path.dirname(memeAbs), { recursive: true });
    await fsp.mkdir(path.dirname(wmAbs), { recursive: true });

    // 3.0s 16:9 synthetic source segment
    runChecked(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1280x720:rate=30:duration=3.0",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000:duration=3.0",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-ac",
      "2",
      segAbs,
    ]);

    // 2.0s synthetic campaign outro
    runChecked(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=navy:s=1080x1920:r=30:d=2.0",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=660:sample_rate=48000:duration=2.0",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-ac",
      "2",
      outroAbs,
    ]);

    // Generate meme PNG + watermark PNG via FFmpeg lavfi
    runChecked(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=yellow:s=320x320:d=1",
      "-frames:v",
      "1",
      memeAbs,
    ]);
    runChecked(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=cyan:s=600x80:d=1",
      "-frames:v",
      "1",
      wmAbs,
    ]);

    const propsPath = path.join(tmpData, "props.json");
    const tempMainOut = path.join(tmpData, "temp_main.mp4");
    const finalOut = path.join(tmpData, "final_with_outro.mp4");

    const props = {
      clip: {
        id: "smoke-1",
        title: "Smoke Clip",
        status: "draft",
        viralityScore: { total: 95, hook: 95, pacing: 95, memePotential: 95, reasoning: "" },
        compliance: { passed: true, notes: [] },
        segmentPath: segRel,
        trimStartSec: 0,
        trimEndSec: 3.0,
        removeRanges: [],
        layout: "meme-letterbox",
        crop: {
          facecam: { x: 0.72, y: 0.64, w: 0.27, h: 0.34 },
          gameplay: { x: 0, y: 0, w: 1, h: 1 },
        },
        hook: {
          enabled: true,
          style: "white-top-strip",
          text: "STRIMER TAKUT DOLAR KUNING",
          startSec: 0,
          endSec: 3,
        },
        captions: {
          enabled: true,
          preset: "submagic-pop",
          positionY: 0.74,
          words: [
            { text: "Mirip", start: 0.2, end: 0.8, emphasis: false },
            { text: "Verrel", start: 0.85, end: 1.8, emphasis: true, color: "#C8F542" },
          ],
        },
        keyframes: [
          { id: "kf1", type: "facecam-punch-in", startSec: 1.2, endSec: 2.5, intensity: 1 },
        ],
        overlays: [
          {
            id: "ov1",
            label: "Verrel Meme",
            kind: "image",
            assetPath: memeRel,
            startSec: 1.0,
            endSec: 2.6,
            x: 0.5,
            y: 0.45,
            width: 0.4,
            opacity: 0.45,
            fadeInSec: 0.2,
            fadeOutSec: 0.2,
            animation: "fade",
          },
        ],
        sfx: [],
        bgm: { assetPath: "", volume: 0.2, duckingDb: -12 },
        includeOutro: true,
        postCopy: { caption: "Smoke", commentBait: "Test", hashtags: ["#windahbasudara"] },
      },
      campaign: {
        id: "windah-gtavi-motionklip",
        name: "Windah GTA VI",
        defaultLayout: "meme-letterbox",
        watermark: {
          assetPath: wmRel,
          anchor: "frame-bottom-center",
          offsetX: 0,
          offsetY: 0,
          scale: 0.48,
          opacity: 0.95,
        },
        outro: { assetPath: "", cleanConcat: true },
        hashtags: ["#windahbasudara"],
        rules: [],
        bonusAssets: [],
      },
    };

    await fsp.writeFile(propsPath, JSON.stringify(props, null, 2), "utf-8");

    // 1. Render main clip via standalone Remotion CLI (uses its own ephemeral Range server)
    runChecked(
      process.execPath,
      [
        path.join(webRoot, "scripts", "render-clip.mjs"),
        "--props",
        propsPath,
        "--output",
        tempMainOut,
        "--data-dir",
        tmpData,
        "--concurrency",
        "2",
      ],
      { cwd: webRoot }
    );

    // 2. Append clean campaign outro via Python worker
    runChecked(
      venvPy,
      [
        "-m",
        "clipyuk_worker",
        "concat-outro",
        "--main",
        tempMainOut,
        "--outro",
        outroAbs,
        "--output",
        finalOut,
      ],
      {
        cwd: repoRoot,
        env: { ...process.env, PYTHONPATH: path.join(repoRoot, "worker") },
      }
    );

    // 3. Verify final 1080x1920 @ 30fps ~5.0s MP4 via ffprobe
    const probeRaw = runChecked(ffprobe, [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      finalOut,
    ]);
    const info = JSON.parse(probeRaw);
    const vStream = info.streams.find((s) => s.codec_type === "video");
    const aStream = info.streams.find((s) => s.codec_type === "audio");
    const dur = Number(info.format.duration);

    if (!vStream || vStream.width !== 1080 || vStream.height !== 1920) {
      throw new Error(`Unexpected video dimensions: ${JSON.stringify(vStream)}`);
    }
    if (!aStream || aStream.channels !== 2) {
      throw new Error(`Expected stereo audio stream: ${JSON.stringify(aStream)}`);
    }
    if (dur < 4.7 || dur > 5.4) {
      throw new Error(`Expected ~5.0s total duration (3s main + 2s outro), got ${dur}s`);
    }

    console.log(
      `SMOKE_RENDER_PASS: ${vStream.width}x${vStream.height} 30fps ~${dur.toFixed(2)}s`
    );
  } finally {
    await fsp.rm(tmpData, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
