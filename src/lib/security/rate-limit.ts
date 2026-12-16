/**
 * Rate limiter in-memory per window waktu untuk melindungi endpoint sensitif
 * (generasi & validasi QR, login, dll.).
 */

interface RateBucket {
  count: number;
  resetAtMs: number;
}

const buckets = new Map<string, RateBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): RateLimitResult {
  const now = params.nowMs ?? Date.now();
  const current = buckets.get(params.key);

  // Pembersihan ringan agar map tidak tumbuh tanpa batas
  if (buckets.size > 2000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAtMs <= now) {
        buckets.delete(k);
      }
    }
  }

  if (!current || current.resetAtMs <= now) {
    buckets.set(params.key, {
      count: 1,
      resetAtMs: now + params.windowMs,
    });
    return {
      allowed: true,
      remaining: Math.max(0, params.limit - 1),
      retryAfterSeconds: Math.ceil(params.windowMs / 1000),
    };
  }

  if (current.count >= params.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAtMs - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - current.count),
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAtMs - now) / 1000)),
  };
}

export function resetRateLimitBuckets(): void {
  buckets.clear();
}
