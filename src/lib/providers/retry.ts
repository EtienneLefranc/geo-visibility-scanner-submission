const DEFAULT_ATTEMPTS = 6;
const BASE_DELAY_MS = 1500;
const MAX_DELAY_MS = 25_000;

export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { label?: string; attempts?: number } = {}
): Promise<T> {
  const attempts = opts.attempts ?? DEFAULT_ATTEMPTS;
  let lastErr: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRetryable(err) || attempt === attempts - 1) throw err;
      const retryAfter = parseRetryAfter(err);
      const backoff = Math.min(
        MAX_DELAY_MS,
        Math.round(BASE_DELAY_MS * Math.pow(2, attempt) * (0.7 + Math.random() * 0.6))
      );
      const wait = Math.max(retryAfter ?? 0, backoff);
      if (process.env.NODE_ENV !== "production") {
        console.warn(
          `[retry] ${opts.label ?? "call"} attempt ${attempt + 1}/${attempts} → ${humanize(err)} · waiting ${wait}ms`
        );
      }
      await sleep(wait);
    }
  }
  throw lastErr;
}

function isRetryable(err: unknown): boolean {
  const status = readStatus(err);
  if (status === 429) return true;
  if (status !== undefined && status >= 500 && status < 600) return true;
  const msg = String((err as { message?: string })?.message ?? "");
  if (/ECONNRESET|ETIMEDOUT|EAI_AGAIN|overloaded|rate.?limit/i.test(msg)) return true;
  return false;
}

function readStatus(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const e = err as { status?: number; statusCode?: number; response?: { status?: number } };
  return e.status ?? e.statusCode ?? e.response?.status;
}

function parseRetryAfter(err: unknown): number | null {
  const msg = String((err as { message?: string })?.message ?? "");
  const m = msg.match(/try again in ([0-9.]+)(ms|s)/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2].toLowerCase() === "s" ? n * 1000 : n;
}

function humanize(err: unknown): string {
  const status = readStatus(err);
  const msg = String((err as { message?: string })?.message ?? err).slice(0, 140);
  return status ? `${status} ${msg}` : msg;
}

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}
