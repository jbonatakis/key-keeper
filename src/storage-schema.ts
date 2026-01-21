export const STORAGE_SCHEMA_VERSION = 1;

export type ProviderName = string;
export type Origin = string;

export interface ApiKeyEntry {
  key: string;
  ttlSeconds: number | null;
  createdAt: number;
  expiresAt?: number;
}

export type ApiKeysByProvider = Record<ProviderName, ApiKeyEntry>;

export type Allowlist = Origin[];

export interface ProviderPolicy {
  allowedOperations: string[];
  tokenCap: number;
  allowStreaming: boolean;
}

export type PoliciesByProvider = Record<ProviderName, ProviderPolicy>;
export type PoliciesByOrigin = Record<Origin, PoliciesByProvider>;

export interface RateLimitCounter {
  usedTokens: number;
  resetAt: number;
}

export type RateLimitsByProvider = Record<ProviderName, RateLimitCounter>;
export type RateLimitsByOrigin = Record<Origin, RateLimitsByProvider>;

export interface StorageSchema {
  schemaVersion: number;
  apiKeys: ApiKeysByProvider;
  allowlist: Allowlist;
  policies: PoliciesByOrigin;
  rateLimits: RateLimitsByOrigin;
}

export function createEmptyStorage(): StorageSchema {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    apiKeys: {},
    allowlist: [],
    policies: {},
    rateLimits: {},
  };
}

export function computeExpiresAt(
  createdAt: number,
  ttlSeconds: number | null
): number | undefined {
  if (!ttlSeconds || ttlSeconds <= 0) {
    return undefined;
  }
  return createdAt + ttlSeconds * 1000;
}

export function isKeyExpired(entry: ApiKeyEntry, nowMs: number): boolean {
  if (!entry.expiresAt) {
    return false;
  }
  return nowMs >= entry.expiresAt;
}
