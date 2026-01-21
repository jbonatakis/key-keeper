export type ProviderOperation = string;
export type ProviderParams = Record<string, unknown>;

export interface ProviderExecuteResult<T = unknown> {
  data: T;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
}

export interface ProviderStreamChunk<T = unknown> {
  data: T;
  done?: boolean;
}

export interface ProviderAdapter {
  readonly providerName: string;

  executeOperation(
    operation: ProviderOperation,
    params: ProviderParams,
    apiKey: string
  ): Promise<ProviderExecuteResult>;

  executeOperationStream?(
    operation: ProviderOperation,
    params: ProviderParams,
    apiKey: string
  ): AsyncIterable<ProviderStreamChunk>;
}

export abstract class BaseProviderAdapter implements ProviderAdapter {
  readonly providerName: string;

  constructor(providerName: string) {
    this.providerName = providerName;
  }

  abstract executeOperation(
    operation: ProviderOperation,
    params: ProviderParams,
    apiKey: string
  ): Promise<ProviderExecuteResult>;

  executeOperationStream?(
    _operation: ProviderOperation,
    _params: ProviderParams,
    _apiKey: string
  ): AsyncIterable<ProviderStreamChunk> {
    throw new Error("Streaming not supported by this provider.");
  }
}
