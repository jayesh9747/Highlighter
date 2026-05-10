import type { AuthResponse, CreateHighlightInput, HighlightDTO, UpdateHighlightInput, UserDTO } from "@highliter/shared";
import { API_BASE_URL, TOKEN_KEY } from "./config";
import { browserApi } from "./browser";

async function authHeaders() {
  const token = await browserApi.getStorage<string>(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    "Content-Type": "application/json",
    ...(await authHeaders()),
    ...(options.headers ?? {})
  };

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: response.statusText } }));
    throw new Error(error.error?.message ?? "Request failed");
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const apiClient = {
  async register(email: string, password: string, name?: string) {
    const result = await request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name })
    });
    await browserApi.setStorage({ [TOKEN_KEY]: result.token });
    return result;
  },
  async login(email: string, password: string) {
    const result = await request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    await browserApi.setStorage({ [TOKEN_KEY]: result.token });
    return result;
  },
  async logout() {
    await browserApi.removeStorage(TOKEN_KEY);
  },
  me() {
    return request<{ user: UserDTO }>("/me");
  },
  createHighlight(input: CreateHighlightInput) {
    return request<{ highlight: HighlightDTO }>("/highlights", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },
  getHighlights(url: string) {
    return request<{ items: HighlightDTO[] }>(`/highlights?url=${encodeURIComponent(url)}`);
  },
  updateHighlight(id: string, input: UpdateHighlightInput) {
    return request<{ highlight: HighlightDTO }>(`/highlights/${id}`, {
      method: "PUT",
      body: JSON.stringify(input)
    });
  },
  deleteHighlight(id: string) {
    return request<void>(`/highlights/${id}`, { method: "DELETE" });
  },
  search(q: string) {
    return request<{ items: HighlightDTO[] }>(`/search?q=${encodeURIComponent(q)}`);
  }
};
