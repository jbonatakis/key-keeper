import {
  BaseProviderAdapter,
  ProviderExecuteResult,
  ProviderParams,
  ProviderStreamChunk,
} from "./provider-adapter.js";

const OPENAI_ENDPOINT = "https://api.openai.com/v1/chat/completions";

export class OpenAIAdapter extends BaseProviderAdapter {
  constructor() {
    super("openai");
  }

  async executeOperation(
    operation: string,
    params: ProviderParams,
    apiKey: string
  ): Promise<ProviderExecuteResult> {
    if (operation !== "responses.create") {
      throw new Error(`Unsupported operation: ${operation}`);
    }

    const response = await fetch(OPENAI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ ...params, stream: false }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `OpenAI request failed (${response.status}): ${errorText}`
      );
    }

    const data = await response.json();
    return { data, usage: data.usage };
  }

  async *executeOperationStream(
    operation: string,
    params: ProviderParams,
    apiKey: string
  ): AsyncIterable<ProviderStreamChunk> {
    if (operation !== "responses.create") {
      throw new Error(`Unsupported operation: ${operation}`);
    }

    const response = await fetch(OPENAI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ ...params, stream: true }),
    });

    if (!response.ok || !response.body) {
      const errorText = await response.text();
      throw new Error(
        `OpenAI request failed (${response.status}): ${errorText}`
      );
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });

      let splitIndex = buffer.indexOf("\n\n");
      while (splitIndex !== -1) {
        const chunk = buffer.slice(0, splitIndex).trim();
        buffer = buffer.slice(splitIndex + 2);
        splitIndex = buffer.indexOf("\n\n");

        const lines = chunk.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data:")) {
            continue;
          }
          const payload = line.replace(/^data:\s*/, "");
          if (payload === "[DONE]") {
            yield { data: null, done: true };
            return;
          }
          try {
            const data = JSON.parse(payload);
            yield { data };
          } catch (error) {
            throw new Error(`Failed to parse stream chunk: ${String(error)}`);
          }
        }
      }
    }
  }
}
