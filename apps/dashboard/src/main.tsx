import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type { HighlightDTO, UserDTO } from "@highliter/shared";
import { api, clearToken, getToken } from "./api";
import "./styles.css";

function App() {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [highlights, setHighlights] = useState<HighlightDTO[]>([]);
  const [query, setQuery] = useState("");
  const [domain, setDomain] = useState("");
  const [color, setColor] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  useEffect(() => {
    if (!getToken()) return;
    void api.me().then((result) => setUser(result.user)).catch(() => clearToken());
  }, []);

  useEffect(() => {
    if (!user) return;
    const handle = window.setTimeout(() => {
      void loadHighlights();
    }, 200);
    return () => window.clearTimeout(handle);
  }, [user, query, domain, color]);

  const domains = useMemo(() => Array.from(new Set(highlights.map((item) => item.domain))).sort(), [highlights]);

  async function loadHighlights() {
    setLoading(true);
    setError("");
    try {
      const response = await api.search(query, { domain, color });
      setHighlights(response.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load highlights");
    } finally {
      setLoading(false);
    }
  }

  async function authenticate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    setError("");
    try {
      const response = authMode === "login" ? await api.login(email, password) : await api.register(email, password);
      setUser(response.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    }
  }

  async function updateNote(item: HighlightDTO) {
    const note = window.prompt("Edit note", item.note);
    if (note === null) return;
    const response = await api.updateHighlight(item.id, { note });
    setHighlights((current) => current.map((existing) => (existing.id === item.id ? response.highlight : existing)));
  }

  async function deleteHighlight(id: string) {
    await api.deleteHighlight(id);
    setHighlights((current) => current.filter((item) => item.id !== id));
  }

  if (!user) {
    return (
      <main className="auth-shell">
        <section className="auth-panel">
          <h1>Highliter</h1>
          <p>Sign in to review important ChatGPT highlights and notes.</p>
          <form onSubmit={(event) => void authenticate(event)}>
            <input name="email" type="email" placeholder="Email" required />
            <input name="password" type="password" placeholder="Password" required minLength={8} />
            <button type="submit" onClick={() => setAuthMode("login")}>Login</button>
            <button type="submit" className="secondary" onClick={() => setAuthMode("register")}>
              Create account
            </button>
          </form>
          {error && <p className="error">{error}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <h1>Highlights</h1>
          <p>{user.email}</p>
        </div>
        <button
          className="secondary"
          onClick={() => {
            clearToken();
            setUser(null);
            setHighlights([]);
          }}
        >
          Logout
        </button>
      </header>

      <section className="filters">
        <input type="search" placeholder="Search text, notes, and page titles" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select value={domain} onChange={(event) => setDomain(event.target.value)}>
          <option value="">All domains</option>
          {domains.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select value={color} onChange={(event) => setColor(event.target.value)}>
          <option value="">All colors</option>
          <option value="yellow">Yellow</option>
          <option value="green">Green</option>
          <option value="pink">Pink</option>
          <option value="blue">Blue</option>
        </select>
      </section>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Loading...</p>}

      <section className="grid">
        {highlights.map((item) => (
          <article className="highlight-card" key={item.id}>
            <div className={`color ${item.color}`} />
            <p className="selected">{item.selectedText}</p>
            {item.note && <p className="note">{item.note}</p>}
            {item.sourceApp === "chatgpt" && (
              <p className="meta">
                ChatGPT{item.messageRole ? ` · ${item.messageRole}` : ""}{item.messageIndex !== undefined ? ` · turn ${item.messageIndex + 1}` : ""}
              </p>
            )}
            <a href={item.url} target="_blank" rel="noreferrer">
              {item.conversationTitle || item.pageTitle || item.domain}
            </a>
            <footer>
              <span>{new Date(item.createdAt).toLocaleDateString()}</span>
              <div>
                <button className="secondary" onClick={() => void updateNote(item)}>
                  Edit
                </button>
                <button className="danger" onClick={() => void deleteHighlight(item.id)}>
                  Delete
                </button>
              </div>
            </footer>
          </article>
        ))}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
