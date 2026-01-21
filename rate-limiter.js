import { getPolicy, getRateLimit, setRateLimit } from "./storage-service.js";

const RATE_LIMIT_PERIOD_MS = 24 * 60 * 60 * 1000;

function getNextReset(nowMs) {
  return nowMs + RATE_LIMIT_PERIOD_MS;
}

export async function checkAndConsumeTokens(origin, provider, tokens) {
  const policy = await getPolicy(origin, provider);
  const tokenCap = policy?.tokenCap ?? 0;
  const now = Date.now();
  const current = await getRateLimit(origin, provider);

  let usedTokens = current?.usedTokens ?? 0;
  let resetAt = current?.resetAt ?? getNextReset(now);

  if (now >= resetAt) {
    usedTokens = 0;
    resetAt = getNextReset(now);
  }

  const projected = usedTokens + Math.max(0, tokens);
  const allowed = projected <= tokenCap;
  const remaining = Math.max(0, tokenCap - projected);

  if (allowed) {
    await setRateLimit(origin, provider, { usedTokens: projected, resetAt });
    usedTokens = projected;
  }

  return { allowed, remaining, resetAt, usedTokens };
}

export async function getRemainingTokens(origin, provider) {
  const policy = await getPolicy(origin, provider);
  const tokenCap = policy?.tokenCap ?? 0;
  const now = Date.now();
  const current = await getRateLimit(origin, provider);

  let usedTokens = current?.usedTokens ?? 0;
  let resetAt = current?.resetAt ?? getNextReset(now);

  if (now >= resetAt) {
    usedTokens = 0;
    resetAt = getNextReset(now);
  }

  const remaining = Math.max(0, tokenCap - usedTokens);
  return { allowed: usedTokens <= tokenCap, remaining, resetAt, usedTokens };
}
