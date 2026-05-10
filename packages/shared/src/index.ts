export type HighlightColor = "yellow" | "green" | "pink" | "blue";

export interface UserDTO {
  id: string;
  email: string;
  name?: string;
  createdAt: string;
}

export interface AnchorData {
  startOffset: number;
  endOffset: number;
  prefixText: string;
  suffixText: string;
  domPath: string;
  occurrenceIndex: number;
}

export interface HighlightDTO extends AnchorData {
  id: string;
  userId: string;
  url: string;
  normalizedUrl: string;
  domain: string;
  pageTitle: string;
  sourceApp?: string;
  conversationId?: string;
  conversationTitle?: string;
  messageRole?: "user" | "assistant" | "system" | "unknown";
  messageIndex?: number;
  selectedText: string;
  note: string;
  color: HighlightColor;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserDTO;
}

export interface CreateHighlightInput extends AnchorData {
  url: string;
  domain: string;
  pageTitle: string;
  sourceApp?: string;
  conversationId?: string;
  conversationTitle?: string;
  messageRole?: "user" | "assistant" | "system" | "unknown";
  messageIndex?: number;
  selectedText: string;
  note?: string;
  color?: HighlightColor;
}

export interface UpdateHighlightInput {
  note?: string;
  color?: HighlightColor;
}

export interface ApiErrorResponse {
  error: {
    message: string;
    code?: string;
  };
}

export interface ApiListResponse<T> {
  items: T[];
}
