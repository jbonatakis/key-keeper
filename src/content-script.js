(() => {
  const PORT_NAME = "key-keeper";
  const PAGE_SOURCE = "key-keeper-page";
  const EXT_SOURCE = "key-keeper-extension";

  const port = chrome.runtime.connect({ name: PORT_NAME });

  window.addEventListener("message", (event) => {
    if (event.source !== window) {
      return;
    }
    const message = event.data;
    if (!message || message.source !== PAGE_SOURCE || message.type !== "request") {
      return;
    }
    port.postMessage(message.payload);
  });

  port.onMessage.addListener((payload) => {
    const type = payload && "chunk" in payload ? "stream" : "response";
    window.postMessage(
      {
        source: EXT_SOURCE,
        type,
        payload,
      },
      "*"
    );
  });

  port.onDisconnect.addListener(() => {
    window.postMessage(
      {
        source: EXT_SOURCE,
        type: "disconnect",
        payload: { message: "Extension disconnected." },
      },
      "*"
    );
  });

  const injectedScript = document.createElement("script");
  injectedScript.textContent = `(() => {
    const PAGE_SOURCE = "${PAGE_SOURCE}";
    const EXT_SOURCE = "${EXT_SOURCE}";

    function createId() {
      if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
      }
      return Math.random().toString(36).slice(2);
    }

    const pending = new Map();
    const listeners = new Map();

    window.addEventListener("message", (event) => {
      if (event.source !== window) {
        return;
      }
      const message = event.data;
      if (!message || message.source !== EXT_SOURCE) {
        return;
      }
      if (message.type === "response") {
        const { id } = message.payload || {};
        const entry = pending.get(id);
        if (!entry) {
          return;
        }
        pending.delete(id);
        if (message.payload && message.payload.success === false) {
          entry.reject(message.payload.error);
        } else {
          entry.resolve(message.payload);
        }
      }
      if (message.type === "stream") {
        const { id } = message.payload || {};
        const handler = listeners.get(id);
        if (handler) {
          handler(message.payload);
          if (message.payload && message.payload.done) {
            listeners.delete(id);
          }
        }
      }
      if (message.type === "disconnect") {
        pending.forEach(({ reject }) =>
          reject({ message: "Extension disconnected." })
        );
        pending.clear();
        listeners.clear();
      }
    });

    function request(payload, onChunk) {
      const id = payload.id || createId();
      const message = { ...payload, id };
      const promise = new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
      });
      if (typeof onChunk === "function") {
        listeners.set(id, onChunk);
      }
      window.postMessage(
        {
          source: PAGE_SOURCE,
          type: "request",
          payload: message,
        },
        "*"
      );
      return promise;
    }

    window.keyKeeper = {
      request,
      version: 1,
    };
  })();`;

  (document.head || document.documentElement).appendChild(injectedScript);
  injectedScript.remove();
})();
