# X1 Chat

<p align="center">
  <img src="docs/banner.png" alt="X1 Chat — private, local AI chat" width="100%">
</p>

A private, local AI chat app. It talks to [Ollama](https://ollama.com) on your machine and saves chats in a local SQLite database (`data/x1chat.db`), with an optional cloud layer for [Neon](https://neon.tech) (PostgreSQL).

## Features

- Streaming replies from local Ollama models
- Reply cache for repeat prompts (streamed replay), model list cache, and long-lived static asset cache
- Max performance mode: all CPU threads, larger batch, model preloaded at startup and kept in RAM/VRAM
- Chat history in local SQLite, with an optional Neon Postgres layer and localStorage fallback
- One-click desktop auto-update with download progress
- Image attachments
- Markdown rendering with an HTML allowlist and LaTeX math (KaTeX)
- Context window trimming to fit `num_ctx`
- System prompt prefix cache (`lib/prompt-cache.ts`)
- Export chat as Markdown or JSON, import from JSON
- Keyboard shortcuts, Apple-style dark/light theme, responsive sidebar
- shadcn/ui component library (`components/ui`) with Tailwind CSS
- Speed stats (tokens per second) while generating

## Screenshot

<p align="center">
  <img src="docs/screenshot.png" alt="X1 Chat desktop app" width="100%">
</p>

## Tech stack

- Next.js 14 (App Router), React 18, TypeScript (strict)
- Tailwind CSS and inline styles
- Zustand for client state
- Local SQLite (`better-sqlite3`), with an optional Neon serverless Postgres layer (`@neondatabase/serverless`)
- Ollama for model inference
- `marked` for Markdown and `katex` for math

## Requirements

- Node.js 22.12+ and npm (`better-sqlite3` requires Node 22 or newer; KaTeX's CLI dependency needs 22.12+)
- Ollama running at `http://127.0.0.1:11434` with at least one model pulled (for example `ollama pull llama3.2`)
- No database account needed: chats are saved in a local SQLite file (`data/x1chat.db`)

## Quick start (desktop)

1. Install [Ollama](https://ollama.com) and pull a model, for example `ollama pull llama3.2`.
2. Clone and install:

   ```bash
   git clone https://github.com/0xMudit/x1-chat.git
   cd x1-chat
   npm install
   ```

3. Start the desktop app:

   ```bash
   npm run desktop
   ```

   On the first run this builds the app and opens X1 Chat in its own desktop window. The local server runs inside the app and stops when you close the window.

   On startup, X1 Chat checks Ollama and starts it if needed, then picks an installed model. If no model exists, it offers to download `llama3.2` (about 2 GB) with one click.

Chats are saved in `data/x1chat.db` in development, and in the app-data folder (`<userData>/data/x1chat.db`) in a packaged build. `X1_DB_PATH` overrides the path.

To open X1 Chat in a browser instead (dev mode with hot reload), use `npm run dev`.

If Ollama is not running, the app shows "Not connected". Start Ollama and pull a model first.

### Build a desktop installer

```bash
npm run dist
```

This uses electron-builder to write an installer to `dist-electron/` (NSIS on Windows, DMG on macOS, AppImage on Linux). Build on the target OS.

Windows builds are unsigned by default, so SmartScreen warns until you sign them. To sign, set `CSC_LINK` (path or base64 of a `.pfx` code-signing certificate) and `CSC_KEY_PASSWORD` before running `npm run dist`; electron-builder signs the executable and installer automatically.

### Auto-update

The desktop app checks GitHub releases once after startup and every 6 hours. When a newer version is found, a card in the bottom-right corner shows the new version and an **Update now** button. Clicking it downloads the installer with a live progress bar, then launches the installer and restarts the app.

To publish an update:

1. Bump `version` in `package.json`.
2. Run `npm run dist` on the target OS.
3. Create a GitHub release tagged `v<version>` (for example `v2.1.0`) and attach the installer to it (the `.exe` on Windows, `.dmg` on macOS, `.AppImage` on Linux).

The updater reads the latest GitHub release from `0xMudit/x1-chat`. Set `X1_UPDATE_URL` to point at your own JSON manifest instead (useful for testing or self-hosting):

```json
{ "version": "2.1.0", "url": "https://example.com/X1-Chat-Setup-2.1.0.exe", "notes": "What's new", "size": 12345678 }
```

In development, update checks are skipped unless `X1_UPDATE_URL` is set. `X1_UPDATE_CHECK_DELAY_MS` overrides the startup delay before the first check.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `OLLAMA_URL` | No | Ollama server URL. Default: `http://127.0.0.1:11434` (see `lib/ollama.ts`) |
| `X1_DB_PATH` | No | SQLite file path. Default: `data/x1chat.db` (see `lib/db.ts`) |
| `X1_RESPONSE_CACHE_TTL_MS` | No | Reply cache TTL in milliseconds. Default: `600000` (10 minutes). `0` disables the cache (see `lib/response-cache.ts`) |
| `X1_MAX_PERFORMANCE` | No | Set to `0` to turn off max-performance request options (all CPU threads, larger batch). Default: on (see `lib/performance.ts`) |
| `X1_UPDATE_URL` | No | Custom update feed URL (GitHub release JSON or simple manifest). Default: latest GitHub release (see `desktop/updater.cjs`) |
| `X1_UPDATE_CHECK_DELAY_MS` | No | Delay before the first update check after the desktop window loads. Default: `3500` |
| `DATABASE_URL` | No | Only for the optional cloud Neon layer (`lib/neon-db.ts`). Not used by the app by default. |

## Docker

Build the image:

```bash
docker build -t x1-chat .
```

Run it:

```bash
docker run -p 3000:3000 \
  -v x1data:/app/data \
  -e OLLAMA_URL="http://host.docker.internal:11434" \
  x1-chat
```

The `x1data` volume keeps the local SQLite database (`/app/data/x1chat.db`) between container runs.

Inside a container, `127.0.0.1` is the container, not your machine. On Docker Desktop (Windows and macOS), use `http://host.docker.internal:11434` to reach Ollama on the host. On Linux, use the host IP or add `--add-host=host.docker.internal:host-gateway`.

The image uses Next.js standalone output and runs as a non-root user on port 3000.

The beta image uses Node 22 and downloads the model files from the project's Google Drive folder into `/app/model` at build time (see the `model` stage in `Dockerfile`). The build fails if the download fails or the files do not match their SHA-256 checksums. Model files are not stored in git.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run desktop` | Build if needed, start production, and launch the Electron window |
| `npm test` | Run unit tests (Vitest) |
| `npm run typecheck` | Type check with TypeScript (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`next lint`) |

## Project structure

```
app/
  api/                 API routes (chat, models, chats, messages, stop, health)
  layout.tsx           Root layout and metadata
  page.tsx             Main chat screen
  globals.css          Theme variables and styles
components/            UI components (Sidebar, Header, MessageList, Composer, Dialogs)
  ui/                  shadcn/ui primitives (button, dialog, select, dropdown-menu, ...)
hooks/useGenerate.ts   Sending, streaming, stop and regenerate logic
lib/
  context.ts           Context window trimming and reply reserve
  prompt-cache.ts      Server-side system prompt cache
  db.ts                Local SQLite storage (default data layer)
  response-cache.ts    LRU/TTL cache for completed chat replies
  models-cache.ts      30-second cache for the Ollama model list
  performance.ts       Max-performance Ollama options (all CPU threads, larger batch)
  neon-db.ts           Optional Neon Postgres layer (not used by default)
  ollama.ts            Ollama URL from OLLAMA_URL
  markdown.ts          Markdown renderer with HTML allowlist
  utils.ts             Small helpers
  store/index.ts         Zustand store (chats, settings, theme)
types/index.ts         Shared TypeScript types
desktop/main.cjs       Electron main process (window + local server)
desktop/updater.cjs    Auto-update check, download progress, and installer launch
desktop/updater-core.cjs  Version comparison and release/asset parsing helpers
desktop/preload.cjs    Safe IPC bridge exposing the updater to the UI
components/UpdateBanner.tsx  In-app update prompt and progress UI
scripts/desktop.mjs    Build if needed, then launch Electron
docs/stories/          Feature stories and roadmap
public/                Icons and web manifest
```

## API routes

| Route | Purpose |
| --- | --- |
| `POST /api/chat` | Stream a reply from Ollama |
| `GET /api/models` | List Ollama models |
| `POST /api/stop` | Stop generation |
| `POST /api/preload` | Load a model into RAM/VRAM at startup and keep it loaded |
| `GET /api/modelinfo` | Model details |
| `GET /api/health` | Health check (app and Ollama) |
| `GET, POST /api/chats` | List and create chats |
| `GET, PUT, DELETE /api/chats/[id]` | Read, update and delete a chat |
| `GET, POST, PUT /api/chats/[id]/messages` | List, add and update messages |

## Roadmap

Feature stories are in [`docs/stories/`](docs/stories/). Open stories include user accounts, real token counting, chat search, file chat, tool use, branching, auto titles, local-first sync, and native performance work.

Each story has acceptance criteria and implementation notes. Pick one and follow [CONTRIBUTING.md](CONTRIBUTING.md).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before you open a pull request.

## License

MIT — see [`LICENSE`](LICENSE).
