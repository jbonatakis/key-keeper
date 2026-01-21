import { getStorage, removeApiKey } from "./storage-service.js";
import { isKeyExpired } from "./storage-schema.js";

const ALARM_NAME = "key-keeper-ttl";
const PERIOD_MINUTES = 60;

export function initTtlManager(): void {
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: PERIOD_MINUTES });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) {
      void pruneExpiredKeys();
    }
  });
}

export async function pruneExpiredKeys(): Promise<string[]> {
  const storage = await getStorage();
  const now = Date.now();
  const removed: string[] = [];

  for (const [provider, entry] of Object.entries(storage.apiKeys)) {
    if (isKeyExpired(entry, now)) {
      await removeApiKey(provider);
      removed.push(provider);
    }
  }

  return removed;
}
