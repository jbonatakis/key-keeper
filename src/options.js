const STORAGE_DEFAULTS = {
  schemaVersion: 1,
  apiKeys: {},
  allowlist: [],
  policies: {},
  rateLimits: {},
};

const storageKeys = [
  "schemaVersion",
  "apiKeys",
  "allowlist",
  "policies",
  "rateLimits",
];

function getStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.get(storageKeys, (result) => {
      resolve({ ...STORAGE_DEFAULTS, ...result });
    });
  });
}

function setStorage(values) {
  return new Promise((resolve) => {
    chrome.storage.local.set(values, () => resolve());
  });
}

function computeExpiresAt(createdAt, ttlSeconds) {
  if (!ttlSeconds || ttlSeconds <= 0) {
    return undefined;
  }
  return createdAt + ttlSeconds * 1000;
}

function normalizeOrigin(value) {
  try {
    return new URL(value).origin;
  } catch (error) {
    return null;
  }
}

function setStatus(message, isError = false) {
  const status = document.getElementById("status-message");
  if (!status) {
    return;
  }
  status.textContent = message;
  status.style.color = isError ? "crimson" : "inherit";
}

function renderApiKeys(apiKeys) {
  const tbody = document.querySelector("#api-keys-table tbody");
  if (!tbody) {
    return;
  }
  tbody.textContent = "";
  Object.entries(apiKeys).forEach(([provider, entry]) => {
    const row = document.createElement("tr");
    const expires =
      entry.expiresAt ? new Date(entry.expiresAt).toLocaleString() : "Never";

    row.innerHTML = `
      <td>${provider}</td>
      <td>${expires}</td>
      <td><button data-provider="${provider}">Remove</button></td>
    `;
    row.querySelector("button")?.addEventListener("click", async () => {
      const storage = await getStorage();
      delete storage.apiKeys[provider];
      await setStorage({ apiKeys: storage.apiKeys });
      renderApiKeys(storage.apiKeys);
      setStatus(`Removed key for ${provider}.`);
    });
    tbody.appendChild(row);
  });
}

function renderAllowlist(allowlist) {
  const list = document.getElementById("allowlist-list");
  if (!list) {
    return;
  }
  list.textContent = "";
  allowlist.forEach((origin) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.textContent = "Remove";
    button.addEventListener("click", async () => {
      const storage = await getStorage();
      storage.allowlist = storage.allowlist.filter((item) => item !== origin);
      await setStorage({ allowlist: storage.allowlist });
      renderAllowlist(storage.allowlist);
      setStatus(`Removed ${origin} from allowlist.`);
    });
    item.textContent = origin + " ";
    item.appendChild(button);
    list.appendChild(item);
  });
}

function renderPolicies(policies) {
  const tbody = document.querySelector("#policies-table tbody");
  if (!tbody) {
    return;
  }
  tbody.textContent = "";
  Object.entries(policies).forEach(([origin, providerPolicies]) => {
    Object.entries(providerPolicies).forEach(([provider, policy]) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${origin}</td>
        <td>${provider}</td>
        <td>${policy.allowedOperations.join(", ")}</td>
        <td>${policy.tokenCap}</td>
        <td>${policy.allowStreaming ? "Yes" : "No"}</td>
        <td><button data-origin="${origin}" data-provider="${provider}">Remove</button></td>
      `;
      row.querySelector("button")?.addEventListener("click", async () => {
        const storage = await getStorage();
        if (storage.policies[origin]) {
          delete storage.policies[origin][provider];
          if (Object.keys(storage.policies[origin]).length === 0) {
            delete storage.policies[origin];
          }
        }
        await setStorage({ policies: storage.policies });
        renderPolicies(storage.policies);
        setStatus(`Removed policy for ${origin} / ${provider}.`);
      });
      tbody.appendChild(row);
    });
  });
}

async function loadAndRender() {
  const storage = await getStorage();
  renderApiKeys(storage.apiKeys);
  renderAllowlist(storage.allowlist);
  renderPolicies(storage.policies);
}

document.addEventListener("DOMContentLoaded", () => {
  const apiKeyForm = document.getElementById("api-key-form");
  const allowlistForm = document.getElementById("allowlist-form");
  const policyForm = document.getElementById("policy-form");

  apiKeyForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const providerInput = document
      .getElementById("provider-name")
      ?.value?.trim();
    const provider = providerInput ? providerInput.toLowerCase() : "";
    const key = document.getElementById("api-key")?.value?.trim();
    const ttlSecondsValue = document
      .getElementById("ttl-seconds")
      ?.value?.trim();
    const ttlSeconds = ttlSecondsValue ? Number(ttlSecondsValue) : null;

    if (!provider || !key) {
      setStatus("Provider and API key are required.", true);
      return;
    }

    const storage = await getStorage();
    const createdAt = Date.now();
    storage.apiKeys[provider] = {
      key,
      ttlSeconds,
      createdAt,
      expiresAt: computeExpiresAt(createdAt, ttlSeconds),
    };
    await setStorage({ apiKeys: storage.apiKeys });
    renderApiKeys(storage.apiKeys);
    apiKeyForm.reset();
    setStatus(`Saved key for ${provider}.`);
  });

  allowlistForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = document.getElementById("allowlist-origin")?.value?.trim();
    const origin = value ? normalizeOrigin(value) : null;
    if (!origin) {
      setStatus("Enter a valid origin URL.", true);
      return;
    }
    const storage = await getStorage();
    if (!storage.allowlist.includes(origin)) {
      storage.allowlist.push(origin);
      await setStorage({ allowlist: storage.allowlist });
      renderAllowlist(storage.allowlist);
      allowlistForm.reset();
      setStatus(`Added ${origin} to allowlist.`);
    } else {
      setStatus(`${origin} is already allowlisted.`);
    }
  });

  policyForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const originValue = document.getElementById("policy-origin")?.value?.trim();
    const origin = originValue ? normalizeOrigin(originValue) : null;
    const providerInput = document
      .getElementById("policy-provider")
      ?.value?.trim();
    const provider = providerInput ? providerInput.toLowerCase() : "";
    const operationsValue = document
      .getElementById("policy-operations")
      ?.value?.trim();
    const tokenCapValue = document
      .getElementById("policy-token-cap")
      ?.value?.trim();
    const allowStreaming = !!document.getElementById("policy-streaming")?.checked;

    if (!origin || !provider || !operationsValue || !tokenCapValue) {
      setStatus("All policy fields are required.", true);
      return;
    }

    const tokenCap = Number(tokenCapValue);
    if (!Number.isFinite(tokenCap) || tokenCap < 0) {
      setStatus("Token cap must be a non-negative number.", true);
      return;
    }

    const allowedOperations = operationsValue
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (allowedOperations.length === 0) {
      setStatus("Provide at least one allowed operation.", true);
      return;
    }

    const storage = await getStorage();
    if (!storage.policies[origin]) {
      storage.policies[origin] = {};
    }
    storage.policies[origin][provider] = {
      allowedOperations,
      tokenCap,
      allowStreaming,
    };
    await setStorage({ policies: storage.policies });
    renderPolicies(storage.policies);
    policyForm.reset();
    setStatus(`Saved policy for ${origin} / ${provider}.`);
  });

  loadAndRender().catch((error) => {
    setStatus(`Failed to load settings: ${String(error)}`, true);
  });
});
