import type { HighlightDTO, UserDTO } from "@highliter/shared";
import type { HighlightDocument } from "../models/Highlight.js";
import type { UserDocument } from "../models/User.js";

export function serializeUser(user: UserDocument): UserDTO {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name ?? undefined,
    createdAt: user.createdAt.toISOString()
  };
}

export function serializeHighlight(highlight: HighlightDocument): HighlightDTO {
  return {
    id: highlight._id.toString(),
    userId: highlight.userId.toString(),
    url: highlight.url,
    normalizedUrl: highlight.normalizedUrl,
    domain: highlight.domain,
    pageTitle: highlight.pageTitle,
    sourceApp: highlight.sourceApp ?? undefined,
    conversationId: highlight.conversationId ?? undefined,
    conversationTitle: highlight.conversationTitle ?? undefined,
    messageRole: highlight.messageRole ?? undefined,
    messageIndex: highlight.messageIndex ?? undefined,
    selectedText: highlight.selectedText,
    note: highlight.note,
    color: highlight.color,
    startOffset: highlight.startOffset,
    endOffset: highlight.endOffset,
    prefixText: highlight.prefixText,
    suffixText: highlight.suffixText,
    domPath: highlight.domPath,
    occurrenceIndex: highlight.occurrenceIndex,
    createdAt: highlight.createdAt.toISOString(),
    updatedAt: highlight.updatedAt.toISOString()
  };
}
