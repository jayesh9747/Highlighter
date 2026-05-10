import type { CreateHighlightInput, HighlightDTO } from "@highliter/shared";
import { captureSelection, findRangeForHighlight, unwrapHighlight, wrapRange } from "./anchoring";
import { getChatGptContext, getChatGptRestoreRoot } from "./chatgpt";
import "./styles.css";

type RuntimeResponse<T> = { ok: true; payload: T } | { ok: false; error: string };

let toolbar: HTMLDivElement | null = null;
let activeSelection: ReturnType<typeof captureSelection> | null = null;
let lastRestoredUrl = location.href;
let restoreTimer: number | undefined;

document.addEventListener("mouseup", () => {
  setTimeout(showToolbarForSelection, 0);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hideToolbar();
});

scheduleRestore();
watchUrlChanges();
watchDynamicChatContent();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "content:refresh") {
    void restoreHighlights(true).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message.type === "content:delete-local") {
    unwrapHighlight(message.payload.id);
    sendResponse({ ok: true });
    return false;
  }
  if (message.type === "content:save-selection") {
    void saveCurrentSelection().then((payload) => sendResponse({ ok: true, payload }));
    return true;
  }
  if (message.type === "content:delete-selection") {
    void deleteSelectedHighlight().then((payload) => sendResponse({ ok: true, payload }));
    return true;
  }
  return false;
});

async function showToolbarForSelection() {
  const selection = window.getSelection();
  if (!selection) return;

  activeSelection = captureSelection(selection);
  if (!activeSelection) {
    hideToolbar();
    return;
  }

  const rect = activeSelection.range.getBoundingClientRect();
  toolbar = toolbar ?? createToolbar();
  toolbar.style.top = `${window.scrollY + rect.top - 42}px`;
  toolbar.style.left = `${window.scrollX + rect.left}px`;
  document.body.append(toolbar);
}

async function saveCurrentSelection() {
  const selection = window.getSelection();
  if (!selection) return { saved: false, reason: "No selected text" };
  activeSelection = captureSelection(selection);
  if (!activeSelection) return { saved: false, reason: "No selected text" };
  await saveActiveHighlight("");
  return { saved: true };
}

async function deleteSelectedHighlight() {
  const selection = window.getSelection();
  const highlight = findSelectedHighlight(selection);
  if (!highlight) return { deleted: false, reason: "Select an existing highlight first" };

  const id = highlight.dataset.highliterId;
  if (!id) return { deleted: false, reason: "Selected highlight has no id" };

  const response = await sendMessage<void>("highlights:delete", { id });
  if (!response.ok) {
    alert(response.error);
    return { deleted: false, reason: response.error };
  }

  unwrapHighlight(id);
  selection?.removeAllRanges();
  return { deleted: true };
}

function findSelectedHighlight(selection: Selection | null) {
  if (!selection || selection.rangeCount === 0) return null;

  const anchorElement = nodeToElement(selection.anchorNode);
  const focusElement = nodeToElement(selection.focusNode);
  const direct = anchorElement?.closest<HTMLElement>("[data-highliter-id]") ?? focusElement?.closest<HTMLElement>("[data-highliter-id]");
  if (direct) return direct;

  const range = selection.getRangeAt(0);
  return Array.from(document.querySelectorAll<HTMLElement>("[data-highliter-id]")).find((element) => range.intersectsNode(element)) ?? null;
}

function nodeToElement(node: Node | null) {
  if (!node) return null;
  return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
}

function createToolbar() {
  const element = document.createElement("div");
  element.className = "highliter-toolbar";
  element.innerHTML = `
    <button data-action="highlight">Highlight</button>
    <button data-action="note">Add Note</button>
    <button data-action="save">Save</button>
    <button data-action="cancel">Cancel</button>
  `;
  element.addEventListener("mousedown", (event) => event.preventDefault());
  element.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const action = target.dataset.action;
    if (action === "cancel") hideToolbar();
    if (action === "highlight") void saveActiveHighlight("");
    if (action === "note" || action === "save") {
      const note = action === "note" ? window.prompt("Note for this highlight", "") ?? "" : "";
      void saveActiveHighlight(note);
    }
  });
  return element;
}

async function saveActiveHighlight(note: string) {
  if (!activeSelection) return;
  const chatGptContext = getChatGptContext(activeSelection.range);
  const input: CreateHighlightInput = {
    url: location.href,
    domain: location.hostname.replace(/^www\./, ""),
    pageTitle: document.title,
    ...chatGptContext,
    selectedText: activeSelection.selectedText,
    note,
    color: "yellow",
    startOffset: activeSelection.startOffset,
    endOffset: activeSelection.endOffset,
    prefixText: activeSelection.prefixText,
    suffixText: activeSelection.suffixText,
    domPath: activeSelection.domPath,
    occurrenceIndex: activeSelection.occurrenceIndex
  };

  const response = await sendMessage<{ highlight: HighlightDTO }>("highlights:create", input);
  if (response.ok) {
    wrapRange(activeSelection.range, response.payload.highlight.id, response.payload.highlight.color);
    window.getSelection()?.removeAllRanges();
    hideToolbar();
  } else {
    alert(response.error);
  }
}

async function restoreHighlights(force = false) {
  if (!force && lastRestoredUrl === location.href && document.querySelector("[data-highliter-id]")) return;
  lastRestoredUrl = location.href;
  const response = await sendMessage<{ items: HighlightDTO[] }>("highlights:list", { url: location.href });
  if (!response.ok) return;

  for (const highlight of response.payload.items) {
    if (document.querySelector(`[data-highliter-id="${CSS.escape(highlight.id)}"]`)) continue;
    const root = highlight.sourceApp === "chatgpt" ? getChatGptRestoreRoot(highlight.messageIndex) : document.body;
    const range = findRangeForHighlight(highlight, root);
    if (range) wrapRange(range, highlight.id, highlight.color);
  }
}

function hideToolbar() {
  toolbar?.remove();
  activeSelection = null;
}

function sendMessage<T>(type: string, payload?: unknown) {
  return chrome.runtime.sendMessage({ type, payload }) as Promise<RuntimeResponse<T>>;
}

function scheduleRestore(force = false) {
  window.clearTimeout(restoreTimer);
  restoreTimer = window.setTimeout(() => {
    void restoreHighlights(force);
  }, 350);
}

function watchUrlChanges() {
  const notify = () => {
    lastRestoredUrl = "";
    scheduleRestore(true);
  };
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;

  history.pushState = function pushState(...args) {
    const result = originalPushState.apply(this, args);
    notify();
    return result;
  };

  history.replaceState = function replaceState(...args) {
    const result = originalReplaceState.apply(this, args);
    notify();
    return result;
  };

  window.addEventListener("popstate", notify);
}

function watchDynamicChatContent() {
  if (!location.hostname.includes("chatgpt.com") && !location.hostname.includes("chat.openai.com")) return;

  const observer = new MutationObserver(() => scheduleRestore());
  observer.observe(document.body, { childList: true, subtree: true });
}
