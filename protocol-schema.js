export const PROTOCOL_VERSION = 1;

export const PROTOCOL_ERROR_CODES = {
  INVALID_REQUEST: "INVALID_REQUEST",
  ORIGIN_NOT_ALLOWED: "ORIGIN_NOT_ALLOWED",
  POLICY_VIOLATION: "POLICY_VIOLATION",
  RATE_LIMITED: "RATE_LIMITED",
  KEY_MISSING: "KEY_MISSING",
  KEY_EXPIRED: "KEY_EXPIRED",
  PROVIDER_NOT_FOUND: "PROVIDER_NOT_FOUND",
  OPERATION_NOT_SUPPORTED: "OPERATION_NOT_SUPPORTED",
  STREAMING_NOT_ALLOWED: "STREAMING_NOT_ALLOWED",
  PROVIDER_ERROR: "PROVIDER_ERROR",
  INTERNAL_ERROR: "INTERNAL_ERROR",
};

export function isRequestMessage(message) {
  return (
    typeof message === "object" &&
    message !== null &&
    "operation" in message &&
    "provider" in message &&
    "params" in message
  );
}

export function isStreamChunkMessage(message) {
  return (
    typeof message === "object" &&
    message !== null &&
    "chunk" in message &&
    !("success" in message)
  );
}
