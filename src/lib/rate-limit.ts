/**
 * Brute-force protection for the three password/PIN forms.
 *
 * Three buckets, all counting failures only:
 *   pair    one device against one account   8 in 5 minutes
 *   ip      one device against any account   60 in 5 minutes, 200 for delegates
 *           because a whole hall can share one Wi-Fi address (skipped when the
 *           address is unknown, otherwise one person could lock out everyone)
 *   account any device against one account   100 in 15 minutes (guessing from
 *           many addresses)
 *
 * Kept in memory: the app is a single process, and a restart is an admin action.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MINUTE = 60 * 1000;
const MAX_BUCKETS = 10_000;

function rules(scope: string, ip: string, account: string) {
  const name = account.trim().toLowerCase();
  const list = [
    { key: `${scope}|pair|${ip}|${name}`, max: 8, windowMs: 5 * MINUTE },
    { key: `${scope}|account|${name}`, max: 100, windowMs: 15 * MINUTE },
  ];
  if (ip !== "local") {
    const max = scope === "portal" ? 200 : 60;
    list.push({ key: `${scope}|ip|${ip}`, max, windowMs: 5 * MINUTE });
  }
  return list;
}

function live(key: string): Bucket | undefined {
  const bucket = buckets.get(key);
  if (bucket && Date.now() > bucket.resetAt) {
    buckets.delete(key);
    return undefined;
  }
  return bucket;
}

export function loginBlocked(scope: string, ip: string, account: string): boolean {
  return rules(scope, ip, account).some(({ key, max }) => (live(key)?.count ?? 0) >= max);
}

export function loginFailed(scope: string, ip: string, account: string) {
  if (buckets.size > MAX_BUCKETS) {
    for (const key of buckets.keys()) live(key);
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }
  for (const { key, windowMs } of rules(scope, ip, account)) {
    const bucket = live(key);
    if (bucket) bucket.count += 1;
    else buckets.set(key, { count: 1, resetAt: Date.now() + windowMs });
  }
}

export function loginSucceeded(scope: string, ip: string, account: string) {
  buckets.delete(rules(scope, ip, account)[0].key);
}
