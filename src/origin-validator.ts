import {
  PROTOCOL_ERROR_CODES,
  RequestMessage,
} from "./protocol-schema.js";
import { getPolicy, isOriginAllowed } from "./storage-service.js";
import type { ProviderPolicy } from "./storage-schema.js";

export interface ValidationSuccess {
  ok: true;
  policy: ProviderPolicy;
}

export interface ValidationFailure {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}

export type ValidationResult = ValidationSuccess | ValidationFailure;

export async function validateOriginAndPolicy(
  origin: string,
  request: RequestMessage
): Promise<ValidationResult> {
  const allowed = await isOriginAllowed(origin);
  if (!allowed) {
    return {
      ok: false,
      error: {
        code: PROTOCOL_ERROR_CODES.ORIGIN_NOT_ALLOWED,
        message: `Origin not allowed: ${origin}`,
      },
    };
  }

  const policy = await getPolicy(origin, request.provider);
  if (!policy) {
    return {
      ok: false,
      error: {
        code: PROTOCOL_ERROR_CODES.POLICY_VIOLATION,
        message: `No policy for ${origin} / ${request.provider}.`,
      },
    };
  }

  if (!policy.allowedOperations.includes(request.operation)) {
    return {
      ok: false,
      error: {
        code: PROTOCOL_ERROR_CODES.POLICY_VIOLATION,
        message: `Operation not allowed: ${request.operation}.`,
      },
    };
  }

  if (request.stream && !policy.allowStreaming) {
    return {
      ok: false,
      error: {
        code: PROTOCOL_ERROR_CODES.STREAMING_NOT_ALLOWED,
        message: "Streaming responses are not allowed for this origin.",
      },
    };
  }

  return { ok: true, policy };
}
