import { describe, expect, it } from "vitest";
import { getChatGptContext } from "./chatgpt";

describe("ChatGPT context", () => {
  it("captures conversation and message metadata for ChatGPT pages", () => {
    document.title = "Important Architecture Notes - ChatGPT";
    document.body.innerHTML = `
      <main>
        <article data-message-author-role="user">question</article>
        <article data-message-author-role="assistant"><p>answer with target text</p></article>
      </main>
    `;

    const textNode = document.querySelectorAll("article")[1]!.querySelector("p")!.firstChild!;
    const range = document.createRange();
    range.setStart(textNode, 12);
    range.setEnd(textNode, 18);

    const context = getChatGptContext(range, { hostname: "chatgpt.com", pathname: "/c/abc123" });

    expect(context).toEqual({
      sourceApp: "chatgpt",
      conversationId: "abc123",
      conversationTitle: "Important Architecture Notes",
      messageRole: "assistant",
      messageIndex: 1
    });
  });

  it("skips non-ChatGPT pages", () => {
    document.body.innerHTML = "<p>target</p>";
    const range = document.createRange();
    range.selectNodeContents(document.querySelector("p")!);

    expect(getChatGptContext(range, { hostname: "example.com", pathname: "/" })).toBeUndefined();
  });
});
