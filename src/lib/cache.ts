import { createHash } from "crypto";

type Entry<T> = { value: T; expiresAt: number };

const store = new Map<string, Entry<unknown>>();

export function isCacheEnabled(): boolean {
  if (process.env.GEO_CACHE === "0") return false;
  if (process.env.GEO_CACHE === "1") return true;
  return process.env.NODE_ENV === "development";
}

export function cacheTtlMs(): number {
  const raw = Number(process.env.GEO_CACHE_TTL_MS ?? 86_400_000);
  return Number.isFinite(raw) && raw > 0 ? raw : 86_400_000;
}

export function cacheKey(parts: (string | undefined)[]): string {
  return createHash("sha256").update(parts.filter(Boolean).join("\0")).digest("hex");
}

export async function withCache<T>(
  key: string,
  fn: () => Promise<T>,
  ttlMs = cacheTtlMs()
): Promise<T> {
  if (!isCacheEnabled()) return fn();

  const hit = store.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.value as T;
  }

  const value = await fn();
  store.set(key, { value, expiresAt: Date.now() + ttlMs });

  if (store.size > 500) {
    const now = Date.now();
    for (const [k, e] of store) {
      if (e.expiresAt <= now) store.delete(k);
    }
  }

  return value;
}
