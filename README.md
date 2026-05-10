# Highliter

Highliter is an MVP web annotation system focused on saving important parts of ChatGPT conversations. It ships as a Chrome Manifest V3 extension with an Express API, MongoDB persistence, JWT authentication, and a small React dashboard.

## Structure

```text
apps/api          Express + MongoDB Atlas backend
apps/extension    Chrome MV3 extension with content/background/popup code
apps/dashboard    React dashboard for search, filters, edit, delete
packages/shared   Shared TypeScript DTOs and API shapes
```

## Requirements

- Node.js 20+
- MongoDB Atlas connection string
- Chrome for the first extension target

## Setup

```bash
npm install
cp .env.example .env
```

Edit `.env`:

```bash
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/highliter
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
PORT=4000
CORS_ORIGINS=http://localhost:5173,chrome-extension://YOUR_EXTENSION_ID
VITE_API_BASE_URL=http://localhost:4000
```

## Run Locally

Start the API:

```bash
npm run dev:api
```

Start the dashboard:

```bash
npm run dev:dashboard
```

Build the extension:

```bash
npm run build --workspace @highliter/extension
```

Load `apps/extension/dist` in Chrome:

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click `Load unpacked`.
4. Select `apps/extension/dist`.

After Chrome assigns an extension ID, add it to `CORS_ORIGINS` and restart the API.

## API

- `POST /auth/register`
- `POST /auth/login`
- `GET /me`
- `POST /highlights`
- `GET /highlights?url=`
- `GET /highlights/page?domain=`
- `PUT /highlights/:id`
- `DELETE /highlights/:id`
- `GET /search?q=`

All routes except register/login and health require `Authorization: Bearer <jwt>`.

## Highlight Anchoring

The extension stores exact text, surrounding prefix/suffix context, DOM path, offsets, and occurrence index. Restore order is:

1. exact text occurrence
2. prefix/suffix context match
3. DOM path and offset fallback

If restore confidence is too low, the highlight stays available in popup/dashboard but is not injected into the page.

## ChatGPT Use Case

The extension works on normal webpages, but the main MVP use case is ChatGPT chat highlighting:

- Supports `https://chatgpt.com/c/{conversationId}` and `https://chat.openai.com/c/{conversationId}`.
- Stores `sourceApp`, `conversationId`, `conversationTitle`, `messageRole`, and `messageIndex` with each highlight.
- Normalizes ChatGPT URLs to the conversation URL, so query strings and hash changes do not break restore.
- Watches ChatGPT single-page navigation, so opening a different chat fetches that chat's highlights.
- Restores inside the original message turn first to avoid matching repeated text in another answer.

## How to Highlight

Mouse flow:

1. Select text in a ChatGPT message.
2. Click `Highlight` to save immediately, or `Add Note` to attach a note.
3. Reopen the same ChatGPT chat later and the highlight will be restored.

Keyboard flow:

1. Select text in a ChatGPT message.
2. Press `Ctrl+Shift+H`.
3. The selected text is saved as a yellow highlight.

Delete by keyboard:

1. Select text inside an existing highlight.
2. Press `Ctrl+Shift+D`.
3. The highlight is removed from the page and deleted from the backend.

Chrome lets users change extension shortcuts at `chrome://extensions/shortcuts`.

## Tests

```bash
npm test
```

Current coverage includes API auth/highlight scoping and extension text anchoring helpers.

## Future Extension Points

- Tags and collections
- Export/import
- Keyboard shortcuts
- Multi-color toolbar picker
- Firefox packaging using the same WebExtensions adapter layer
