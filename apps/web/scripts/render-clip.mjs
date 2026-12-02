import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..", "..");

function parseArgs(argv) {
  const out = { concurrency: 2, dataDir: "" };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--props") out.propsPath = argv[++i];
    else if (arg === "--output") out.outputPath = argv[++i];
    else if (arg === "--data-dir") out.dataDir = argv[++i];
    else if (arg === "--concurrency") out.concurrency = Number(argv[++i]) || 2;
  }
  if (!out.propsPath || !out.outputPath) {
    throw new Error("Usage: node scripts/render-clip.mjs --props <json> --output <mp4> [--data-dir <dir>] [--concurrency 2]");
  }
  return out;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".wav") return "audio/wav";
  if (ext === ".mp3") return "audio/mpeg";
  return "application/octet-stream";
}

function startLocalMediaServer(dataRoot) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const urlObj = new URL(req.url || "/", "http://127.0.0.1");
        if (!urlObj.pathname.startsWith("/api/media/")) {
          res.writeHead(404).end("Not found");
          return;
        }
        const rawRel = urlObj.pathname
          .slice("/api/media/".length)
          .split("/")
          .map((p) => decodeURIComponent(p))
          .join("/");
        if (!rawRel || rawRel.split("/").includes("..")) {
          res.writeHead(403).end("Forbidden");
          return;
        }
        const target = path.resolve(dataRoot, rawRel);
        const relCheck = path.relative(dataRoot, target);
        if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
          res.writeHead(403).end("Forbidden");
          return;
        }
        const stat = await fsp.stat(target);
        const mime = getMimeType(target);
        const range = req.headers.range;
        if (range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (!match) {
            res.writeHead(416).end();
            return;
          }
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Math.min(stat.size - 1, Number(match[2])) : stat.size - 1;
          if (start >= stat.size || start > end) {
            res.writeHead(416, { "Content-Range": `bytes */${stat.size}` }).end();
            return;
          }
          res.writeHead(206, {
            "Content-Type": mime,
            "Accept-Ranges": "bytes",
            "Content-Range": `bytes ${start}-${end}/${stat.size}`,
            "Content-Length": end - start + 1,
          });
          fs.createReadStream(target, { start, end }).pipe(res);
          return;
        }
        res.writeHead(200, {
          "Content-Type": mime,
          "Accept-Ranges": "bytes",
          "Content-Length": stat.size,
        });
        fs.createReadStream(target).pipe(res);
      } catch {
        res.writeHead(404).end("Not found");
      }
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
    server.on("error", reject);
  });
}

async function computeRemotionSourceHash() {
  const hash = crypto.createHash("sha256");
  async function walk(dir) {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "__tests__") continue;
        await walk(full);
      } else {
        const st = await fsp.stat(full);
        hash.update(`${full}:${st.size}:${Math.floor(st.mtimeMs)}\n`);
      }
    }
  }
  await walk(path.join(webRoot, "src", "remotion"));
  const schemaPath = path.join(webRoot, "src", "lib", "schemas.ts");
  const schemaSt = await fsp.stat(schemaPath);
  hash.update(`schemas:${schemaSt.size}:${Math.floor(schemaSt.mtimeMs)}`);
  return hash.digest("hex").slice(0, 16);
}

async function ensureCachedBundle() {
  const cacheBase = path.join(webRoot, ".remotion-bundle");
  const hashFile = path.join(cacheBase, "source-hash.txt");
  const outDir = path.join(cacheBase, "bundle");
  const currentHash = await computeRemotionSourceHash();

  try {
    const savedHash = (await fsp.readFile(hashFile, "utf-8")).trim();
    const indexHtml = path.join(outDir, "index.html");
    if (savedHash === currentHash && fs.existsSync(indexHtml)) {
      return outDir;
    }
  } catch {
    // Bundle cache miss
  }

  await fsp.rm(outDir, { recursive: true, force: true });
  await fsp.mkdir(cacheBase, { recursive: true });
  console.log(JSON.stringify({ stage: "bundle", progress: 0.05 }));

  const bundled = await bundle({
    entryPoint: path.join(webRoot, "src", "remotion", "index.ts"),
    outDir,
  });
  await fsp.writeFile(hashFile, currentHash, "utf-8");
  return bundled;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const dataRoot = path.resolve(
    args.dataDir || process.env.CLIPYUK_DATA_DIR || path.join(repoRoot, "data")
  );

  // Ensure WinGet FFmpeg bin directory is discoverable if present
  const localAppData = process.env.LOCALAPPDATA || "";
  if (localAppData) {
    const pkgsRoot = path.join(localAppData, "Microsoft", "WinGet", "Packages");
    if (fs.existsSync(pkgsRoot)) {
      for (const pkg of fs.readdirSync(pkgsRoot)) {
        if (!pkg.startsWith("Gyan.FFmpeg")) continue;
        const pkgDir = path.join(pkgsRoot, pkg);
        for (const sub of fs.readdirSync(pkgDir)) {
          const binCandidate = path.join(pkgDir, sub, "bin");
          if (fs.existsSync(path.join(binCandidate, "ffmpeg.exe"))) {
            process.env.PATH = `${binCandidate}${path.delimiter}${process.env.PATH || ""}`;
          }
        }
      }
    }
  }

  const rawProps = JSON.parse(await fsp.readFile(args.propsPath, "utf-8"));
  const { server, baseUrl } = await startLocalMediaServer(dataRoot);

  try {
    const inputProps = {
      ...rawProps,
      mediaBaseUrl: rawProps.mediaBaseUrl || baseUrl,
    };

    const serveUrl = await ensureCachedBundle();
    console.log(JSON.stringify({ stage: "render", progress: 0.12 }));

    const composition = await selectComposition({
      serveUrl,
      id: "ClipYukClip",
      inputProps,
    });

    await fsp.mkdir(path.dirname(path.resolve(args.outputPath)), { recursive: true });

    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      pixelFormat: "yuv420p",
      concurrency: Math.max(1, Math.min(3, args.concurrency)),
      offthreadVideoCacheSizeInBytes: 256 * 1024 * 1024,
      outputLocation: path.resolve(args.outputPath),
      inputProps,
      onProgress: ({ progress }) => {
        const scaled = Math.min(0.99, 0.12 + progress * 0.87);
        console.log(JSON.stringify({ stage: "render", progress: Number(scaled.toFixed(3)) }));
      },
    });

    console.log(JSON.stringify({ stage: "done", progress: 1 }));
  } finally {
    await new Promise((resolve) => server.close(() => resolve()));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack || err.message : String(err));
  process.exit(1);
});
