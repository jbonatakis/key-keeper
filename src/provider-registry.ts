import { OpenAIAdapter } from "./openai-adapter.js";
import type { ProviderAdapter } from "./provider-adapter.js";

const registry = new Map<string, ProviderAdapter>();

const openaiAdapter = new OpenAIAdapter();
registry.set(openaiAdapter.providerName, openaiAdapter);

export function registerAdapter(adapter: ProviderAdapter): void {
  registry.set(adapter.providerName, adapter);
}

export function getAdapter(providerName: string): ProviderAdapter | null {
  return registry.get(providerName) || null;
}

export function listProviders(): string[] {
  return Array.from(registry.keys());
}
