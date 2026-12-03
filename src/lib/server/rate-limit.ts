import "server-only";
import type { NextRequest } from "next/server";
import { AppError } from "./core";

type Bucket = { count: number; reset: number };
const buckets = new Map<string, Bucket>();

if (process.env.NODE_ENV !== "test") {
  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) if (bucket.reset <= now) buckets.delete(key);
    if (buckets.size > 20000) buckets.clear();
  }, 10 * 60_000);
  sweeper.unref?.();
}

/** Coarse per-IP fixed-window limiter. In-memory by design: a demo deployment
 *  must not pay for external rate-limit storage. */
export function rateLimit(request: NextRequest, bucket: string, limit: number, windowMs: number): void {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  if (current.count >= limit) throw new AppError("Sovrq soni juda katta. Bir oz kuting va qaytadan urinib ko‘ring.", 429);
  current.count += 1;
}
