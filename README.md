# Testing

A small, standalone, password-protected web application for manually sharing temporary text between your personal devices over HTTPS.

## Features

- **Responsive UI** — Clean desktop and mobile layout built with React and Vite.
- **Password-protected access** — Server-side verification using constant-time HMAC comparison and `HttpOnly`, `SameSite=Strict` signed session cookies.
- **Manual send & retrieve** — Submit text from one device and retrieve it on another authenticated device.
- **Automatic expiration** — Stored text expires automatically after a configurable TTL (default 15 minutes, selectable up to the server-configured maximum).
- **Timestamps & status** — Displays submission timestamp, retrieval timestamp, expiration time, and live countdown.
- **Copy to clipboard** — One-click copy button with visual confirmation.
- **Early deletion** — Delete stored text from the server at any time.
- **Security-first design** — No credentials in frontend code, no logging of message contents, strict input size limits, sliding-window login rate limiting, and security headers via `vercel.json`.

## Tech Stack

- **Frontend:** React 19 + Vite
- **Backend:** Vercel Serverless Functions (Node.js ESM)
- **Storage:** Temporary in-memory server-side storage (`MemoryMessageStore`) behind a `MessageStore` abstraction (`api/_lib/storage/`) so a persistent database (Redis, Vercel KV, Postgres) can be plugged in later without changing route handlers.

## Project Structure

```text
├── api/
│   ├── _lib/
│   │   ├── auth.js              # Constant-time password check & HMAC-SHA256 session cookies
│   │   ├── config.js            # Environment variable parsing & validation
│   │   ├── http.js              # Safe JSON body parsing, security headers, same-origin checks
│   │   ├── rateLimit.js         # Sliding-window login rate limiter
│   │   └── storage/
│   │       ├── interface.js     # MessageStore contract
│   │       ├── memory.js        # Temporary in-memory store with TTL expiration
│   │       └── index.js         # Store factory (swap in persistent DB here)
│   ├── auth/
│   │   ├── login.js             # POST /api/auth/login
│   │   ├── logout.js            # POST /api/auth/logout
│   │   └── session.js           # GET /api/auth/session
│   └── messages/
│       └── index.js             # GET / POST / DELETE /api/messages
├── src/
│   ├── components/
│   │   ├── Header.jsx
│   │   ├── LoginForm.jsx
│   │   ├── RetrievePanel.jsx
│   │   └── SubmitPanel.jsx
│   ├── lib/
│   │   ├── api.js
│   │   └── format.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── tests/
│   ├── api.test.js
│   ├── auth.test.js
│   └── storage.test.js
├── .env.example
├── .gitignore
├── vercel.json
└── vite.config.js
```

## Environment Variables

Copy `.env.example` to `.env.local` for local development (never commit `.env` or `.env.local`):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `APP_ACCESS_PASSWORD` | Yes | — | Shared password required to unlock a session. |
| `SESSION_SECRET` | Yes | — | Random secret (32+ bytes recommended) for signing `HttpOnly` session cookies. |
| `MESSAGE_TTL_SECONDS` | No | `900` | Default message expiration time in seconds (15 minutes). |
| `MAX_TTL_SECONDS` | No | `86400` | Maximum selectable message expiration time in seconds (24 hours). |
| `MAX_MESSAGE_LENGTH` | No | `10000` | Maximum allowed message length in characters. |
| `SESSION_TTL_SECONDS` | No | `43200` | Session cookie lifetime in seconds (12 hours). |

Generate a strong `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and fill in `APP_ACCESS_PASSWORD` and `SESSION_SECRET`.

3. Start the dev server (includes local `/api/*` middleware):

   ```bash
   npm run dev
   ```

4. Run the test suite:

   ```bash
   npm test
   ```

5. Build the production bundle:

   ```bash
   npm run build
   ```

## Deploying to Vercel

1. Import this repository into Vercel (or run `vercel` with the Vercel CLI).
2. Set `APP_ACCESS_PASSWORD` and `SESSION_SECRET` (plus any optional overrides) in **Project Settings → Environment Variables**.
3. Deploy. Vercel serves the site over HTTPS and applies the security headers defined in `vercel.json`.

> **Note on Temporary Storage:** The default `MemoryMessageStore` stores the active message in server instance memory with automatic TTL expiration. On serverless platforms, cold starts or traffic across separate function instances do not share in-memory state. To make storage durable across all serverless instances, implement a `MessageStore` subclass (for example backed by Upstash Redis / Vercel KV or Postgres) and return it from `api/_lib/storage/index.js`.
