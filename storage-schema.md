# storage.local schema

This document defines the data layout stored in `chrome.storage.local` for the
extension. All timestamps are milliseconds since Unix epoch. All origins are
stored as exact origin strings (scheme + host + optional port).

## Top-level keys

- `apiKeys` (object)
- `allowlist` (array)
- `policies` (object)
- `rateLimits` (object)
- `schemaVersion` (number)

## apiKeys

Stores per-provider keys with TTL metadata.

```json
{
  "apiKeys": {
    "openai": {
      "key": "sk-...",
      "ttlSeconds": 86400,
      "createdAt": 1700000000000,
      "expiresAt": 1700086400000
    }
  }
}
```

Rules:
- `expiresAt` is `createdAt + ttlSeconds * 1000`.
- If `ttlSeconds` is 0 or null, treat the key as non-expiring and omit
  `expiresAt`.

## allowlist

Explicit list of approved origins.

```json
{
  "allowlist": [
    "https://example.com",
    "https://app.example.com"
  ]
}
```

## policies

Per-origin, per-provider policy configuration.

```json
{
  "policies": {
    "https://example.com": {
      "openai": {
        "allowedOperations": ["responses.create"],
        "tokenCap": 200000,
        "allowStreaming": true
      }
    }
  }
}
```

Rules:
- `allowedOperations` is an array of operation names (strings).
- `tokenCap` is the maximum tokens per period (see rate limits).
- `allowStreaming` controls whether streaming responses are permitted.

## rateLimits

Token usage counters per origin/provider. The reset period is daily by default,
tracked by `resetAt`.

```json
{
  "rateLimits": {
    "https://example.com": {
      "openai": {
        "usedTokens": 12345,
        "resetAt": 1700086400000
      }
    }
  }
}
```

Rules:
- `usedTokens` is incremented after each request.
- When `Date.now() >= resetAt`, reset `usedTokens` to 0 and advance `resetAt`
  by the period length.

## schemaVersion

```json
{
  "schemaVersion": 1
}
```

Increment this number when a breaking storage change is introduced.
