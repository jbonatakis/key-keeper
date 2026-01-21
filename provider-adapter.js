export class BaseProviderAdapter {
  constructor(providerName) {
    this.providerName = providerName;
  }

  executeOperationStream() {
    throw new Error("Streaming not supported by this provider.");
  }
}
