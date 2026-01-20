export const PROTOCOL_VERSION = 1;

export type OperationName = string;
export type ProviderName = string;

export interface RequestMessage {
  version: number;
  id: string;
  operation: OperationName;
  provider: ProviderName;
  params: Record<string, unknown>;
  stream?: boolean;
}

export interface SuccessResponseMessage<T = unknown> {
  version: number;
  id: string;
  success: true;
  data: T;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
}

export interface ErrorResponseMessage {
  version: number;
  id: string;
  success: false;
  error: {
    code: ProtocolErrorCode;
    message: string;
    details?: unknown;
  };
}

export interface StreamChunkMessage<T = unknown> {
  version: number;
  id: string;
  chunk: T;
  done?: boolean;
}

export type ResponseMessage<T = unknown> =
  | SuccessResponseMessage<T>
  | ErrorResponseMessage;

export type ProtocolMessage<T = unknown> =
  | RequestMessage
  | ResponseMessage<T>
  | StreamChunkMessage<T>;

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
} as const;

export type ProtocolErrorCode =
  (typeof PROTOCOL_ERROR_CODES)[keyof typeof PROTOCOL_ERROR_CODES];

export function isRequestMessage(message: unknown): message is RequestMessage {
  return (
    typeof message === "object" &&
    message !== null &&
    "operation" in message &&
    "provider" in message &&
    "params" in message
  );
}

export function isStreamChunkMessage(
  message: unknown
): message is StreamChunkMessage {
  return (
    typeof message === "object" &&
    message !== null &&
    "chunk" in message &&
    !("success" in message)
  );
}
