import { promises as fs } from "fs";
import path from "path";

// Dev/test only — a throwaway, file-backed stand-in for "reuse rather than regenerate" until a
// real database exists. Never used by production code paths.
const CACHE_DIR = path.join(process.cwd(), ".dev-analysis-cache");

export async function loadCachedJson<T>(name: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(path.join(CACHE_DIR, `${name}.json`), "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function saveCachedJson(name: string, data: unknown): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(path.join(CACHE_DIR, `${name}.json`), JSON.stringify(data, null, 2), "utf-8");
}
