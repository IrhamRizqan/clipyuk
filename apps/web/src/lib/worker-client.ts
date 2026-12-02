import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getRepoRoot } from "./paths";

function findWingetFfmpegBinDir(): string | null {
  const localAppData = process.env.LOCALAPPDATA || "";
  if (!localAppData) return null;
  const wingetLinks = path.join(localAppData, "Microsoft", "WinGet", "Links");
  if (fs.existsSync(path.join(wingetLinks, "ffmpeg.exe"))) {
    return wingetLinks;
  }
  const pkgsRoot = path.join(localAppData, "Microsoft", "WinGet", "Packages");
  if (!fs.existsSync(pkgsRoot)) return null;
  for (const pkg of fs.readdirSync(pkgsRoot)) {
    if (!pkg.startsWith("Gyan.FFmpeg")) continue;
    const pkgDir = path.join(pkgsRoot, pkg);
    for (const sub of fs.readdirSync(pkgDir)) {
      const binCandidate = path.join(pkgDir, sub, "bin");
      if (fs.existsSync(path.join(binCandidate, "ffmpeg.exe"))) {
        return binCandidate;
      }
    }
  }
  return null;
}

export function buildWorkerEnv(): NodeJS.ProcessEnv {
  const repoRoot = getRepoRoot();
  const workerRoot = path.join(repoRoot, "worker");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PYTHONPATH: workerRoot,
    PYTHONIOENCODING: "utf-8",
  };

  const ffmpegDir = findWingetFfmpegBinDir();
  if (ffmpegDir) {
    env.PATH = `${ffmpegDir}${path.delimiter}${env.PATH || ""}`;
  }
  return env;
}

export function getWorkerPythonBin(): string {
  const repoRoot = getRepoRoot();
  const venvPy = path.join(repoRoot, "worker", ".venv", "Scripts", "python.exe");
  if (fs.existsSync(venvPy)) {
    return venvPy;
  }
  return "python";
}

export function runWorkerCommand(
  args: string[],
  signal?: AbortSignal
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const py = getWorkerPythonBin();
    const child = spawn(py, ["-m", "clipyuk_worker", ...args], {
      cwd: getRepoRoot(),
      env: buildWorkerEnv(),
      signal,
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf-8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf-8");
    });
    child.on("error", (err) => reject(err));
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(
            `Worker command [${args[0]}] exited with code ${code}: ${(stderr || stdout).slice(-600)}`
          )
        );
      }
    });
  });
}

declare global {
  // eslint-disable-next-line no-var
  var __clipyukLiveProcesses: Map<string, ChildProcess> | undefined;
}

function getLiveProcessMap(): Map<string, ChildProcess> {
  if (!globalThis.__clipyukLiveProcesses) {
    globalThis.__clipyukLiveProcesses = new Map();
  }
  return globalThis.__clipyukLiveProcesses;
}

export function startDetachedLiveWorker(projectId: string, url: string, projectDir: string): void {
  const map = getLiveProcessMap();
  const existing = map.get(projectId);
  if (existing && existing.exitCode === null) {
    return;
  }
  const py = getWorkerPythonBin();
  const child = spawn(
    py,
    ["-m", "clipyuk_worker", "live-start", "--url", url, "--project-dir", projectDir],
    {
      cwd: getRepoRoot(),
      env: buildWorkerEnv(),
      windowsHide: true,
      stdio: "ignore",
    }
  );
  child.unref();
  map.set(projectId, child);
  child.on("exit", () => {
    if (map.get(projectId) === child) {
      map.delete(projectId);
    }
  });
}
