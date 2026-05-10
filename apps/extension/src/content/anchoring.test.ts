import { describe, expect, it } from "vitest";
import { findRangeForHighlight, wrapRange } from "./anchoring";
import type { HighlightDTO } from "@highliter/shared";

function highlight(overrides: Partial<HighlightDTO>): HighlightDTO {
  return {
    id: "h1",
    userId: "u1",
    url: "https://example.com",
    normalizedUrl: "https://example.com/",
    domain: "example.com",
    pageTitle: "Example",
    selectedText: "target",
    note: "",
    color: "yellow",
    startOffset: 0,
    endOffset: 6,
    prefixText: "",
    suffixText: "",
    domPath: "",
    occurrenceIndex: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
  };
}

describe("anchoring", () => {
  it("finds exact text occurrences", () => {
    document.body.innerHTML = "<p>first target</p><p>second target</p>";
    const range = findRangeForHighlight(highlight({ occurrenceIndex: 1 }));
    expect(range?.toString()).toBe("target");
  });

  it("uses context when exact occurrence is unavailable", () => {
    document.body.innerHTML = "<p>hello target world</p>";
    const range = findRangeForHighlight(highlight({ selectedText: "target", occurrenceIndex: 3, prefixText: "hello ", suffixText: " world" }));
    expect(range?.toString()).toBe("target");
  });

  it("wraps only readable text inside multi-node selections", () => {
    document.body.innerHTML = `
      <ul>
        <li>Stable IP / DNS name</li>
        <li>Load balancing across Pods</li>
      </ul>
    `;
    const range = document.createRange();
    range.selectNodeContents(document.querySelector("ul")!);

    wrapRange(range, "h1", "yellow");

    const marks = Array.from(document.querySelectorAll("[data-highliter-id='h1']"));
    expect(marks.map((mark) => mark.textContent)).toEqual(["Stable IP / DNS name", "Load balancing across Pods"]);
    expect(marks.every((mark) => mark.textContent?.trim())).toBe(true);
  });
});
