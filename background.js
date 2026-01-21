import {
  PROTOCOL_ERROR_CODES,
  PROTOCOL_VERSION,
  isRequestMessage,
} from "./protocol-schema.js";
import { validateOriginAndPolicy } from "./origin-validator.js";
import { checkAndConsumeTokens } from "./rate-limiter.js";
import { getApiKey, removeApiKey } from "./storage-service.js";
import { getAdapter } from "./provider-registry.js";
import { isKeyExpired } from "./storage-schema.js";
import { initTtlManager } from "./ttl-manager.js";

initTtlManager();

function getOriginFromPort(port) {
  const url = port.sender?.url;
  if (!url) {
    return null;
  }
  try {
    return new URL(url).origin;
  } catch (error) {
    return null;
  }
}

function estimateTokens(params) {
  const candidates = [
    params?.max_tokens,
    params?.maxTokens,
    params?.max_output_tokens,
  ];
  const value = candidates.find((candidate) => Number.isFinite(candidate));
  return value ? Number(value) : 0;
}

function sendError(port, id, code, message, details) {
  port.postMessage({
    version: PROTOCOL_VERSION,
    id,
    success: false,
    error: { code, message, details },
  });
}

function sendSuccess(port, id, data, usage) {
  port.postMessage({
    version: PROTOCOL_VERSION,
    id,
    success: true,
    data,
    usage,
  });
}

function sendStreamChunk(port, id, chunk, done = false) {
  port.postMessage({
    version: PROTOCOL_VERSION,
    id,
    chunk,
    done,
  });
}

chrome.runtime.onConnect.addListener((port) => {
  port.onMessage.addListener(async (message) => {
    if (!isRequestMessage(message)) {
      sendError(
        port,
        message?.id,
        PROTOCOL_ERROR_CODES.INVALID_REQUEST,
        "Invalid request message."
      );
      return;
    }

    if (typeof message.provider !== "string") {
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.INVALID_REQUEST,
        "Provider must be a string."
      );
      return;
    }

    const normalizedProvider = message.provider.toLowerCase();
    const normalizedRequest = {
      ...message,
      provider: normalizedProvider,
    };

    if (message.version !== PROTOCOL_VERSION) {
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.INVALID_REQUEST,
        `Unsupported protocol version: ${message.version}`
      );
      return;
    }

    const origin = getOriginFromPort(port);
    if (!origin) {
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.INVALID_REQUEST,
        "Unable to determine request origin."
      );
      return;
    }

    const validation = await validateOriginAndPolicy(origin, normalizedRequest);
    if (!validation.ok) {
      sendError(port, message.id, validation.error.code, validation.error.message);
      return;
    }

    const adapter = getAdapter(normalizedProvider);
    if (!adapter) {
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.PROVIDER_NOT_FOUND,
        `Unknown provider: ${normalizedProvider}`
      );
      return;
    }

    const apiKeyEntry = await getApiKey(normalizedProvider);
    if (!apiKeyEntry) {
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.KEY_MISSING,
        `No API key found for provider: ${normalizedProvider}`
      );
      return;
    }

    if (isKeyExpired(apiKeyEntry, Date.now())) {
      await removeApiKey(normalizedProvider);
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.KEY_EXPIRED,
        `API key expired for provider: ${normalizedProvider}`
      );
      return;
    }

    const tokenEstimate = estimateTokens(message.params);
    const rateResult = await checkAndConsumeTokens(
      origin,
      normalizedProvider,
      tokenEstimate
    );

    if (!rateResult.allowed) {
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.RATE_LIMITED,
        "Token cap exceeded for this origin/provider."
      );
      return;
    }

    try {
      if (message.stream) {
        if (!adapter.executeOperationStream) {
          sendError(
            port,
            message.id,
            PROTOCOL_ERROR_CODES.OPERATION_NOT_SUPPORTED,
            "Streaming not supported by this provider."
          );
          return;
        }
        for await (const chunk of adapter.executeOperationStream(
          message.operation,
          message.params,
          apiKeyEntry.key
        )) {
          sendStreamChunk(port, message.id, chunk.data, chunk.done);
        }
      } else {
        const result = await adapter.executeOperation(
          message.operation,
          message.params,
          apiKeyEntry.key
        );
        sendSuccess(port, message.id, result.data, result.usage);
      }
    } catch (error) {
      sendError(
        port,
        message.id,
        PROTOCOL_ERROR_CODES.PROVIDER_ERROR,
        "Provider request failed.",
        String(error)
      );
    }
  });
});
