import { apiClient } from "../shared/api";

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => undefined);
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "save-highlight") {
    void sendToActiveTab({ type: "content:save-selection" });
  }
  if (command === "delete-highlight") {
    void sendToActiveTab({ type: "content:delete-selection" });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  void handleMessage(message)
    .then((payload) => sendResponse({ ok: true, payload }))
    .catch((error: Error) => sendResponse({ ok: false, error: error.message }));
  return true;
});

async function handleMessage(message: { type: string; payload?: unknown }) {
  switch (message.type) {
    case "auth:login": {
      const payload = message.payload as { email: string; password: string };
      return apiClient.login(payload.email, payload.password);
    }
    case "auth:register": {
      const payload = message.payload as { email: string; password: string; name?: string };
      return apiClient.register(payload.email, payload.password, payload.name);
    }
    case "auth:logout":
      return apiClient.logout();
    case "auth:me":
      return apiClient.me();
    case "highlights:create":
      return apiClient.createHighlight(message.payload as Parameters<typeof apiClient.createHighlight>[0]);
    case "highlights:list": {
      const payload = message.payload as { url: string };
      return apiClient.getHighlights(payload.url);
    }
    case "highlights:update": {
      const payload = message.payload as { id: string; input: Parameters<typeof apiClient.updateHighlight>[1] };
      return apiClient.updateHighlight(payload.id, payload.input);
    }
    case "highlights:delete": {
      const payload = message.payload as { id: string };
      return apiClient.deleteHighlight(payload.id);
    }
    case "highlights:search": {
      const payload = message.payload as { q: string };
      return apiClient.search(payload.q);
    }
    default:
      throw new Error(`Unknown message type: ${message.type}`);
  }
}

async function sendToActiveTab(message: unknown) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab.id) return;
  await chrome.tabs.sendMessage(tab.id, message).catch(() => undefined);
}
