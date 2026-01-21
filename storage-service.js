import {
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
];

function getLocal(keys) {
  return new Promise((resolve) => {
    chrome.storage.local.get(keys, (result) => resolve(result));
  });
}

function setLocal(values) {
  return new Promise((resolve) => {
    chrome.storage.local.set(values, () => resolve());
  });
}

export async function getStorage() {
  const base = createEmptyStorage();
  const stored = await getLocal([...STORAGE_KEYS]);
  return {
    ...base,
    schemaVersion: stored.schemaVersion ?? base.schemaVersion,
    apiKeys: stored.apiKeys ?? base.apiKeys,
    allowlist: stored.allowlist ?? base.allowlist,
    policies: stored.policies ?? base.policies,
    rateLimits: stored.rateLimits ?? base.rateLimits,
  };
}

export async function getApiKey(provider) {
  const { apiKeys } = await getStorage();
  return apiKeys[provider] ?? null;
}

export async function setApiKey(provider, key, ttlSeconds) {
  const storage = await getStorage();
  const createdAt = Date.now();
  const entry = {
    key,
    ttlSeconds,
    createdAt,
    expiresAt: computeExpiresAt(createdAt, ttlSeconds),
  };
  storage.apiKeys[provider] = entry;
  await setLocal({ apiKeys: storage.apiKeys });
  return entry;
}

export async function removeApiKey(provider) {
  const storage = await getStorage();
  delete storage.apiKeys[provider];
  await setLocal({ apiKeys: storage.apiKeys });
}

export async function isApiKeyValid(provider) {
  const entry = await getApiKey(provider);
  if (!entry) {
    return false;
  }
  return !isKeyExpired(entry, Date.now());
}

export async function addOrigin(origin) {
  const storage = await getStorage();
  if (!storage.allowlist.includes(origin)) {
    storage.allowlist.push(origin);
    await setLocal({ allowlist: storage.allowlist });
  }
}

export async function removeOrigin(origin) {
  const storage = await getStorage();
  storage.allowlist = storage.allowlist.filter((item) => item !== origin);
  await setLocal({ allowlist: storage.allowlist });
}

export async function isOriginAllowed(origin) {
  const { allowlist } = await getStorage();
  return allowlist.includes(origin);
}

export async function getAllowlist() {
  const { allowlist } = await getStorage();
  return allowlist;
}

export async function getPolicy(origin, provider) {
  const { policies } = await getStorage();
  return policies[origin]?.[provider] ?? null;
}

export async function setPolicy(origin, provider, policy) {
  const storage = await getStorage();
  if (!storage.policies[origin]) {
    storage.policies[origin] = {};
  }
  storage.policies[origin][provider] = policy;
  await setLocal({ policies: storage.policies });
}

export async function removePolicy(origin, provider) {
  const storage = await getStorage();
  if (storage.policies[origin]) {
    delete storage.policies[origin][provider];
    if (Object.keys(storage.policies[origin]).length === 0) {
      delete storage.policies[origin];
    }
    await setLocal({ policies: storage.policies });
  }
}

export async function getRateLimit(origin, provider) {
  const { rateLimits } = await getStorage();
  return rateLimits[origin]?.[provider] ?? null;
}

export async function setRateLimit(origin, provider, counter) {
  const storage = await getStorage();
  if (!storage.rateLimits[origin]) {
    storage.rateLimits[origin] = {};
  }
  storage.rateLimits[origin][provider] = counter;
  await setLocal({ rateLimits: storage.rateLimits });
}

export async function clearRateLimit(origin, provider) {
  const storage = await getStorage();
  if (storage.rateLimits[origin]) {
    delete storage.rateLimits[origin][provider];
    if (Object.keys(storage.rateLimits[origin]).length === 0) {
      delete storage.rateLimits[origin];
    }
    await setLocal({ rateLimits: storage.rateLimits });
  }
}
