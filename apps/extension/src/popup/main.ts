import type { HighlightDTO } from "@highliter/shared";
import "./popup.css";

type RuntimeResponse<T> = { ok: true; payload: T } | { ok: false; error: string };

const app = document.querySelector<HTMLDivElement>("#app")!;
let state: { authenticated: boolean; highlights: HighlightDTO[]; query: string; error: string } = {
  authenticated: false,
  highlights: [],
  query: "",
  error: ""
};

void boot();

async function boot() {
  const me = await sendMessage("auth:me").catch(() => ({ ok: false as const, error: "Not signed in" }));
  state.authenticated = me.ok;
  await loadHighlights();
  render();
}

async function loadHighlights() {
  if (!state.authenticated) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab.url;
  if (!url) return;
  const response = await sendMessage<{ items: HighlightDTO[] }>("highlights:list", { url });
  if (response.ok) state.highlights = response.payload.items;
}

function render() {
  if (!state.authenticated) {
    app.innerHTML = `
      <section class="panel">
        <h1>Highliter</h1>
        <p class="hint">Save important ChatGPT answers and notes.</p>
        <input id="email" type="email" placeholder="Email" />
        <input id="password" type="password" placeholder="Password" />
        <button id="login">Login</button>
        <button id="register" class="secondary">Create account</button>
        <p class="error">${state.error}</p>
      </section>
    `;
    app.querySelector("#login")?.addEventListener("click", () => void authenticate("auth:login"));
    app.querySelector("#register")?.addEventListener("click", () => void authenticate("auth:register"));
    return;
  }

  const filtered = state.highlights.filter((item) => {
    const needle = state.query.toLowerCase();
    return item.selectedText.toLowerCase().includes(needle) || item.note.toLowerCase().includes(needle);
  });

  app.innerHTML = `
    <section class="panel">
      <header>
        <h1>Page notes</h1>
        <button id="logout" class="icon">Logout</button>
      </header>
      <input id="search" type="search" placeholder="Search this page" value="${escapeHtml(state.query)}" />
      <div class="list">
        ${filtered.map(renderHighlight).join("") || "<p class=\"empty\">No highlights on this page.</p>"}
      </div>
    </section>
  `;

  app.querySelector("#logout")?.addEventListener("click", async () => {
    await sendMessage("auth:logout");
    state = { authenticated: false, highlights: [], query: "", error: "" };
    render();
  });
  app.querySelector("#search")?.addEventListener("input", (event) => {
    state.query = (event.target as HTMLInputElement).value;
    render();
  });
  app.querySelectorAll<HTMLButtonElement>("[data-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.delete!;
      await sendMessage("highlights:delete", { id });
      state.highlights = state.highlights.filter((item) => item.id !== id);
      render();
    });
  });
  app.querySelectorAll<HTMLButtonElement>("[data-edit]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.edit!;
      const current = state.highlights.find((item) => item.id === id);
      const note = prompt("Edit note", current?.note ?? "");
      if (note === null) return;
      const response = await sendMessage<{ highlight: HighlightDTO }>("highlights:update", { id, input: { note } });
      if (response.ok) {
        state.highlights = state.highlights.map((item) => (item.id === id ? response.payload.highlight : item));
        render();
      }
    });
  });
}

async function authenticate(type: "auth:login" | "auth:register") {
  const email = (app.querySelector("#email") as HTMLInputElement).value;
  const password = (app.querySelector("#password") as HTMLInputElement).value;
  const response = await sendMessage(type, { email, password });
  state.error = response.ok ? "" : response.error;
  state.authenticated = response.ok;
  await loadHighlights();
  render();
}

function renderHighlight(item: HighlightDTO) {
  const context = item.sourceApp === "chatgpt"
    ? `<p class="meta">ChatGPT${item.messageRole ? ` · ${escapeHtml(item.messageRole)}` : ""}${item.messageIndex !== undefined ? ` · turn ${item.messageIndex + 1}` : ""}</p>`
    : "";
  return `
    <article class="item">
      <div class="swatch ${item.color}"></div>
      <p class="text">${escapeHtml(item.selectedText)}</p>
      ${context}
      ${item.note ? `<p class="note">${escapeHtml(item.note)}</p>` : ""}
      <div class="actions">
        <button data-edit="${item.id}">Edit</button>
        <button data-delete="${item.id}">Delete</button>
      </div>
    </article>
  `;
}

function sendMessage<T = unknown>(type: string, payload?: unknown) {
  return chrome.runtime.sendMessage({ type, payload }) as Promise<RuntimeResponse<T>>;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char]!);
}
