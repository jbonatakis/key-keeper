export const STORAGE_SCHEMA_VERSION = 1;

export function createEmptyStorage() {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    apiKeys: {},
    allowlist: [],
    policies: {},
    rateLimits: {},
  };
}

export function computeExpiresAt(createdAt, ttlSeconds) {
  if (!ttlSeconds || ttlSeconds <= 0) {
    return undefined;
  }
  return createdAt + ttlSeconds * 1000;
}

export function isKeyExpired(entry, nowMs) {
  if (!entry.expiresAt) {
    return false;
  }
  return nowMs >= entry.expiresAt;
}
