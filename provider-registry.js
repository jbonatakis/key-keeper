import { OpenAIAdapter } from "./openai-adapter.js";

const registry = new Map();

const openaiAdapter = new OpenAIAdapter();
registry.set(openaiAdapter.providerName, openaiAdapter);

export function registerAdapter(adapter) {
  registry.set(adapter.providerName, adapter);
}

export function getAdapter(providerName) {
  return registry.get(providerName) || null;
}

export function listProviders() {
  return Array.from(registry.keys());
}
