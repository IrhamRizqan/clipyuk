import path from "node:path";

export class PathTraversalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PathTraversalError";
  }
}

export function getRepoRoot(): string {
  const cwd = process.cwd();
  if (path.basename(cwd) === "web" && path.basename(path.dirname(cwd)) === "apps") {
    return path.resolve(cwd, "..", "..");
  }
  return cwd;
}

export function getDataRoot(): string {
  const override = process.env.CLIPYUK_DATA_DIR;
  if (override && override.trim().length > 0) {
    return path.resolve(override);
  }
  return path.resolve(getRepoRoot(), "data");
}

export function resolveDataPath(relativePath: string): string {
  if (!relativePath || typeof relativePath !== "string") {
    throw new PathTraversalError("Empty data path");
  }
  const normalizedInput = relativePath.replace(/\\/g, "/").trim();
  if (
    normalizedInput.startsWith("/") ||
    /^[a-zA-Z]:/.test(normalizedInput) ||
    normalizedInput.split("/").includes("..")
  ) {
    throw new PathTraversalError(`Forbidden data path: ${relativePath}`);
  }

  // Strip optional leading "data/" prefix if Agent wrote "data/assets/..."
  const cleanRel = normalizedInput.startsWith("data/")
    ? normalizedInput.slice("data/".length)
    : normalizedInput;

  const root = getDataRoot();
  const resolved = path.resolve(root, cleanRel);
  const relBack = path.relative(root, resolved);
  if (relBack.startsWith("..") || path.isAbsolute(relBack)) {
    throw new PathTraversalError(`Path escapes data root: ${relativePath}`);
  }
  return resolved;
}

export function toDataRelativePath(absPath: string): string {
  const root = getDataRoot();
  const resolved = path.resolve(absPath);
  const rel = path.relative(root, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new PathTraversalError(`Absolute path outside data root: ${absPath}`);
  }
  return rel.split(path.sep).join("/");
}
