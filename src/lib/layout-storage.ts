import { mkdir, copyFile } from "node:fs/promises";
import path from "node:path";

export function layoutMaxBytes() {
  const mb = Number(process.env.LAYOUT_UPLOAD_MAX_MB ?? 150);
  return (Number.isFinite(mb) && mb > 0 ? mb : 150) * 1024 * 1024;
}

export function layoutRoot() {
  return path.join(process.cwd(), "uploads", "layouts");
}

export function layoutRevisionDir(projectId: string, revision: number) {
  return path.join(layoutRoot(), projectId, String(revision));
}

export async function ensureLayoutDir(projectId: string, revision: number) {
  const dir = layoutRevisionDir(projectId, revision);
  await mkdir(dir, { recursive: true });
  return dir;
}

export async function copyLayoutFile(from: string, to: string) {
  await mkdir(path.dirname(to), { recursive: true });
  await copyFile(from, to);
}
