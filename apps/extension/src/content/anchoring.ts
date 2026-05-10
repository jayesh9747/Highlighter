import type { AnchorData, HighlightDTO } from "@highliter/shared";

const CONTEXT_LENGTH = 48;

export interface CapturedSelection extends AnchorData {
  selectedText: string;
  range: Range;
}

export function captureSelection(selection: Selection): CapturedSelection | null {
  if (selection.rangeCount === 0 || selection.isCollapsed) return null;

  const range = selection.getRangeAt(0).cloneRange();
  const selectedText = range.toString().trim();
  if (!selectedText) return null;

  const bodyText = document.body.innerText;
  const beforeText = getTextBeforeRange(range);
  const occurrenceIndex = beforeText.split(selectedText).length - 1;
  const bodyOffset = beforeText.length;

  return {
    selectedText,
    range,
    startOffset: bodyOffset,
    endOffset: bodyOffset + selectedText.length,
    prefixText: bodyText.slice(Math.max(0, bodyOffset - CONTEXT_LENGTH), bodyOffset),
    suffixText: bodyText.slice(bodyOffset + selectedText.length, bodyOffset + selectedText.length + CONTEXT_LENGTH),
    domPath: getDomPath(range.startContainer),
    occurrenceIndex
  };
}

export function findRangeForHighlight(highlight: HighlightDTO, root: ParentNode = document.body): Range | null {
  const exact = findByTextOccurrence(root, highlight.selectedText, highlight.occurrenceIndex);
  if (exact) return exact;

  const withContext = `${highlight.prefixText}${highlight.selectedText}${highlight.suffixText}`;
  const contextRange = findByTextOccurrence(root, withContext, 0);
  if (contextRange) {
    return rangeInside(contextRange, highlight.prefixText.length, highlight.prefixText.length + highlight.selectedText.length);
  }

  return findByDomPath(highlight);
}

export function wrapRange(range: Range, highlightId: string, color: string) {
  if (range.collapsed) return null;
  const textRanges = getTextRanges(range).filter((textRange) => textRange.toString().trim().length > 0);
  if (textRanges.length === 0) return null;

  let firstMark: HTMLElement | null = null;
  for (const textRange of textRanges.reverse()) {
    const mark = createHighlightMark(highlightId, color);
    textRange.surroundContents(mark);
    firstMark = mark;
  }
  return firstMark;
}

export function unwrapHighlight(highlightId: string) {
  document.querySelectorAll(`[data-highliter-id="${CSS.escape(highlightId)}"]`).forEach((node) => {
    const parent = node.parentNode;
    if (!parent) return;
    while (node.firstChild) parent.insertBefore(node.firstChild, node);
    parent.removeChild(node);
    parent.normalize();
  });
}

function getTextBeforeRange(range: Range) {
  const beforeRange = range.cloneRange();
  beforeRange.selectNodeContents(document.body);
  beforeRange.setEnd(range.startContainer, range.startOffset);
  return beforeRange.toString();
}

function getDomPath(node: Node) {
  const parts: string[] = [];
  let current: Node | null = node.nodeType === Node.TEXT_NODE ? node.parentNode : node;
  while (current && current !== document.body) {
    const parent = current.parentNode;
    if (!parent) break;
    const index = Array.from(parent.childNodes).indexOf(current);
    parts.unshift(`${current.nodeName.toLowerCase()}:${index}`);
    current = parent;
  }
  return parts.join("/");
}

function findByDomPath(highlight: HighlightDTO) {
  const parts = highlight.domPath.split("/").filter(Boolean);
  let current: Node = document.body;
  for (const part of parts) {
    const index = Number(part.split(":")[1]);
    const next = current.childNodes[index];
    if (!next) return null;
    current = next;
  }

  const textNode = firstTextNode(current);
  if (!textNode) return null;
  const text = textNode.textContent ?? "";
  const start = Math.min(highlight.startOffset, text.length);
  const end = Math.min(highlight.endOffset, text.length);
  if (start >= end) return null;

  const range = document.createRange();
  range.setStart(textNode, start);
  range.setEnd(textNode, end);
  return range;
}

function firstTextNode(node: Node): Text | null {
  if (node.nodeType === Node.TEXT_NODE) return node as Text;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  return walker.nextNode() as Text | null;
}

function findByTextOccurrence(root: ParentNode, text: string, occurrenceIndex: number) {
  if (!text) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.textContent?.trim()) return NodeFilter.FILTER_REJECT;
      if ((node.parentElement as HTMLElement | null)?.closest("script,style,noscript,textarea,input,.highliter-toolbar")) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  let currentIndex = 0;
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const value = node.textContent ?? "";
    let from = 0;
    while (from <= value.length) {
      const found = value.indexOf(text, from);
      if (found === -1) break;
      if (currentIndex === occurrenceIndex) {
        const range = document.createRange();
        range.setStart(node, found);
        range.setEnd(node, found + text.length);
        return range;
      }
      currentIndex += 1;
      from = found + text.length;
    }
  }
  return null;
}

function rangeInside(range: Range, startOffset: number, endOffset: number) {
  const textNode = firstTextNode(range.commonAncestorContainer);
  if (!textNode) return null;
  const child = document.createRange();
  child.setStart(textNode, startOffset);
  child.setEnd(textNode, endOffset);
  return child;
}

function getTextRanges(range: Range) {
  const textNodes = getIntersectingTextNodes(range);
  return textNodes.flatMap((node) => {
    const text = node.textContent ?? "";
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : text.length;
    if (start >= end) return [];

    const selectedText = text.slice(start, end);
    const leadingWhitespace = selectedText.match(/^\s*/)?.[0].length ?? 0;
    const trailingWhitespace = selectedText.match(/\s*$/)?.[0].length ?? 0;
    const trimmedStart = start + leadingWhitespace;
    const trimmedEnd = end - trailingWhitespace;
    if (trimmedStart >= trimmedEnd) return [];

    const textRange = document.createRange();
    textRange.setStart(node, trimmedStart);
    textRange.setEnd(node, trimmedEnd);
    return [textRange];
  });
}

function getIntersectingTextNodes(range: Range) {
  const container = range.commonAncestorContainer.nodeType === Node.TEXT_NODE
    ? range.commonAncestorContainer.parentNode
    : range.commonAncestorContainer;
  if (!container) return [];

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.textContent?.trim()) return NodeFilter.FILTER_REJECT;
      if ((node.parentElement as HTMLElement | null)?.closest("script,style,noscript,textarea,input,.highliter-toolbar,[data-highliter-id]")) {
        return NodeFilter.FILTER_REJECT;
      }
      return range.intersectsNode(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });

  const nodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    nodes.push(node as Text);
  }
  return nodes;
}

function createHighlightMark(highlightId: string, color: string) {
  const mark = document.createElement("mark");
  mark.dataset.highliterId = highlightId;
  mark.className = `highliter-mark highliter-${color}`;
  mark.title = "Highliter annotation";
  return mark;
}
