import type { AuthResponse, HighlightDTO, UpdateHighlightInput, UserDTO } from "@highliter/shared";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";
const TOKEN_KEY = "highliter.dashboard.jwt";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {})
    }
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: response.statusText } }));
    throw new Error(error.error?.message ?? "Request failed");
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  async login(email: string, password: string) {
    const result = await request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    localStorage.setItem(TOKEN_KEY, result.token);
    return result;
  },
  async register(email: string, password: string) {
    const result = await request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    localStorage.setItem(TOKEN_KEY, result.token);
    return result;
  },
  me() {
    return request<{ user: UserDTO }>("/me");
  },
  search(q: string, filters: { domain?: string; color?: string; from?: string; to?: string }) {
    const params = new URLSearchParams({ q: q || " " });
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    return request<{ items: HighlightDTO[] }>(`/search?${params}`);
  },
  updateHighlight(id: string, input: UpdateHighlightInput) {
    return request<{ highlight: HighlightDTO }>(`/highlights/${id}`, {
      method: "PUT",
      body: JSON.stringify(input)
    });
  },
  deleteHighlight(id: string) {
    return request<void>(`/highlights/${id}`, { method: "DELETE" });
  }
};
