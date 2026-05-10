export interface ChatGptContext {
  sourceApp: "chatgpt";
  conversationId?: string;
  conversationTitle?: string;
  messageRole: "user" | "assistant" | "system" | "unknown";
  messageIndex: number;
}

export function getChatGptContext(range: Range, locationLike: Pick<Location, "hostname" | "pathname"> = window.location): ChatGptContext | undefined {
  if (!isChatGptHost(locationLike.hostname)) return undefined;

  const messageElement = closestMessageElement(range.startContainer);
  const messageElements = getMessageElements();
  const messageIndex = messageElement ? messageElements.indexOf(messageElement) : -1;

  return {
    sourceApp: "chatgpt",
    conversationId: getConversationId(locationLike.pathname),
    conversationTitle: getConversationTitle(),
    messageRole: getMessageRole(messageElement),
    messageIndex: Math.max(0, messageIndex)
  };
}

export function getChatGptRestoreRoot(messageIndex?: number) {
  if (messageIndex === undefined) return document.body;
  return getMessageElements()[messageIndex] ?? document.body;
}

function isChatGptHost(hostname: string) {
  return hostname === "chatgpt.com" || hostname === "chat.openai.com";
}

function getConversationId(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const conversationIndex = segments.indexOf("c");
  if (conversationIndex >= 0) return segments[conversationIndex + 1];
  return undefined;
}

function getConversationTitle() {
  const title = document.title.replace(/\s*-\s*ChatGPT\s*$/i, "").trim();
  return title && title !== "ChatGPT" ? title : undefined;
}

function closestMessageElement(node: Node) {
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  return element?.closest<HTMLElement>("[data-message-author-role], article, [data-testid^='conversation-turn-']") ?? null;
}

function getMessageElements() {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-message-author-role], article, [data-testid^='conversation-turn-']"));
}

function getMessageRole(messageElement: HTMLElement | null): ChatGptContext["messageRole"] {
  const role = messageElement?.dataset.messageAuthorRole;
  if (role === "user" || role === "assistant" || role === "system") return role;

  const labelledRole = messageElement?.getAttribute("data-testid")?.includes("user") ? "user" : undefined;
  return labelledRole ?? "unknown";
}
