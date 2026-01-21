import {
  ApiKeyEntry,
  Allowlist,
  ApiKeysByProvider,
  PoliciesByOrigin,
  ProviderPolicy,
  RateLimitCounter,
  RateLimitsByOrigin,
  StorageSchema,
  computeExpiresAt,
  createEmptyStorage,
  isKeyExpired,
} from "./storage-schema.js";

const STORAGE_KEYS = [
  "schemaVersion",
  "apiKeys",
  "allowlist",
  "policies",
  "rateLimits",
] as const;

type StorageKey = (typeof STORAGE_KEYS)[number];

function getLocal<T>(keys: StorageKey[]): Promise<Partial<StorageSchema>> {
  return new Promise((resolve) => {
    chrome.storage.local.get(keys, (result) => resolve(result));
  });
}

function setLocal(values: Partial<StorageSchema>): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set(values, () => resolve());
  });
}

export async function getStorage(): Promise<StorageSchema> {
  const base = createEmptyStorage();
  const stored = await getLocal([...STORAGE_KEYS]);
  return {
    ...base,
    schemaVersion: stored.schemaVersion ?? base.schemaVersion,
    apiKeys: (stored.apiKeys as ApiKeysByProvider) ?? base.apiKeys,
    allowlist: (stored.allowlist as Allowlist) ?? base.allowlist,
    policies: (stored.policies as PoliciesByOrigin) ?? base.policies,
    rateLimits: (stored.rateLimits as RateLimitsByOrigin) ?? base.rateLimits,
  };
}

export async function getApiKey(
  provider: string
): Promise<ApiKeyEntry | null> {
  const { apiKeys } = await getStorage();
  return apiKeys[provider] ?? null;
}

export async function setApiKey(
  provider: string,
  key: string,
  ttlSeconds: number | null
): Promise<ApiKeyEntry> {
  const storage = await getStorage();
  const createdAt = Date.now();
  const entry: ApiKeyEntry = {
    key,
    ttlSeconds,
    createdAt,
    expiresAt: computeExpiresAt(createdAt, ttlSeconds),
  };
  storage.apiKeys[provider] = entry;
  await setLocal({ apiKeys: storage.apiKeys });
  return entry;
}

export async function removeApiKey(provider: string): Promise<void> {
  const storage = await getStorage();
  delete storage.apiKeys[provider];
  await setLocal({ apiKeys: storage.apiKeys });
}

export async function isApiKeyValid(provider: string): Promise<boolean> {
  const entry = await getApiKey(provider);
  if (!entry) {
    return false;
  }
  return !isKeyExpired(entry, Date.now());
}

export async function addOrigin(origin: string): Promise<void> {
  const storage = await getStorage();
  if (!storage.allowlist.includes(origin)) {
    storage.allowlist.push(origin);
    await setLocal({ allowlist: storage.allowlist });
  }
}

export async function removeOrigin(origin: string): Promise<void> {
  const storage = await getStorage();
  storage.allowlist = storage.allowlist.filter((item) => item !== origin);
  await setLocal({ allowlist: storage.allowlist });
}

export async function isOriginAllowed(origin: string): Promise<boolean> {
  const { allowlist } = await getStorage();
  return allowlist.includes(origin);
}

export async function getAllowlist(): Promise<Allowlist> {
  const { allowlist } = await getStorage();
  return allowlist;
}

export async function getPolicy(
  origin: string,
  provider: string
): Promise<ProviderPolicy | null> {
  const { policies } = await getStorage();
  return policies[origin]?.[provider] ?? null;
}

export async function setPolicy(
  origin: string,
  provider: string,
  policy: ProviderPolicy
): Promise<void> {
  const storage = await getStorage();
  if (!storage.policies[origin]) {
    storage.policies[origin] = {};
  }
  storage.policies[origin][provider] = policy;
  await setLocal({ policies: storage.policies });
}

export async function removePolicy(
  origin: string,
  provider: string
): Promise<void> {
  const storage = await getStorage();
  if (storage.policies[origin]) {
    delete storage.policies[origin][provider];
    if (Object.keys(storage.policies[origin]).length === 0) {
      delete storage.policies[origin];
    }
    await setLocal({ policies: storage.policies });
  }
}

export async function getRateLimit(
  origin: string,
  provider: string
): Promise<RateLimitCounter | null> {
  const { rateLimits } = await getStorage();
  return rateLimits[origin]?.[provider] ?? null;
}

export async function setRateLimit(
  origin: string,
  provider: string,
  counter: RateLimitCounter
): Promise<void> {
  const storage = await getStorage();
  if (!storage.rateLimits[origin]) {
    storage.rateLimits[origin] = {};
  }
  storage.rateLimits[origin][provider] = counter;
  await setLocal({ rateLimits: storage.rateLimits });
}

export async function clearRateLimit(
  origin: string,
  provider: string
): Promise<void> {
  const storage = await getStorage();
  if (storage.rateLimits[origin]) {
    delete storage.rateLimits[origin][provider];
    if (Object.keys(storage.rateLimits[origin]).length === 0) {
      delete storage.rateLimits[origin];
    }
    await setLocal({ rateLimits: storage.rateLimits });
  }
}
