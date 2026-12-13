type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function takeBudget(key: string, limit: number, windowMs: number, now = Date.now()) {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 4000) {
      const expired: string[] = [];
      buckets.forEach((bucket, name) => {
        if (bucket.resetAt <= now) expired.push(name);
      });
      expired.forEach(name => buckets.delete(name));
    }
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export function clientAddress(req: { ip?: string; socket?: { remoteAddress?: string | null } }) {
  const address = req.ip || req.socket?.remoteAddress || "";
  return address.replace(/^::ffff:/, "") || "unknown";
}

export function resetRequestBudgets() {
  buckets.clear();
}
