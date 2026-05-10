export function normalizeUrl(rawUrl: string) {
  const url = new URL(rawUrl);
  const domain = url.hostname.replace(/^www\./, "");

  if (domain === "chatgpt.com" || domain === "chat.openai.com") {
    const conversationId = getChatGptConversationId(url.pathname);
    if (conversationId) {
      return `https://chatgpt.com/c/${conversationId}`;
    }
  }

  url.hash = "";
  url.searchParams.sort();
  return url.toString();
}

export function getDomain(rawUrl: string) {
  return new URL(rawUrl).hostname.replace(/^www\./, "");
}

function getChatGptConversationId(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const conversationIndex = segments.indexOf("c");
  return conversationIndex >= 0 ? segments[conversationIndex + 1] : undefined;
}
