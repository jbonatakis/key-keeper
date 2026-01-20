# Key Keeper

Key Keeper is a MV3 WebExtension that stores API keys with TTL-based expiry and
lets approved origins request provider-agnostic LLM operations through a
versioned `postMessage` protocol.

## Setup (development)

1. Load the extension directory in Chrome or Firefox as an unpacked extension.
2. Open the options page and add an API key for a provider (e.g., `openai`).
3. Add your test origin to the allowlist.
4. Configure a policy with allowed operations and token caps.

## Protocol summary

Requests are sent from the page to the content script via `window.postMessage`:

```json
{
  "version": 1,
  "id": "req-123",
  "operation": "responses.create",
  "provider": "openai",
  "params": {
    "model": "gpt-4o-mini",
    "messages": [{ "role": "user", "content": "Hello" }]
  },
  "stream": false
}
```

Responses are sent back as either:

- Success response with `success: true` and `data`
- Error response with `success: false` and `error.code`
- Streaming chunks with `chunk` and optional `done`

## Example usage

Non-streaming:

```js
const result = await window.keyKeeper.request({
  version: 1,
  operation: "responses.create",
  provider: "openai",
  params: {
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "Hello!" }],
  },
});
console.log(result);
```

Streaming:

```js
window.keyKeeper.request(
  {
    version: 1,
    operation: "responses.create",
    provider: "openai",
    params: {
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Stream me" }],
    },
    stream: true,
  },
  (chunk) => {
    console.log("chunk", chunk);
  }
);
```

## Test page

Open `test.html` on an allowlisted origin to validate the extension.
