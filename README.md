# X1 Chat

A private, local AI chat app. It talks to [Ollama](https://ollama.com) on your machine and saves chats in [Neon](https://neon.tech) (PostgreSQL).

## Features

- Streaming replies from local Ollama models
- Reply cache for repeat prompts (streamed replay), model list cache, and long-lived static asset cache
- Max performance mode: all CPU threads, larger batch, model preloaded at startup and kept in RAM/VRAM
- Chat history in Neon Postgres, with localStorage fallback
- Image attachments
- Markdown rendering with an HTML allowlist
- Context window trimming to fit `num_ctx`
- System prompt prefix cache (`lib/prompt-cache.ts`)
- Export chat as Markdown or JSON, import from JSON
- Keyboard shortcuts, Apple-style dark/light theme, responsive sidebar
- shadcn/ui component library (`components/ui`) with Tailwind CSS
- Speed stats (tokens per second) while generating

## Tech stack

- Next.js 14 (App Router), React 18, TypeScript (strict)
- Tailwind CSS and inline styles
- Zustand for client state
- Neon serverless Postgres (`@neondatabase/serverless`)
- Ollama for model inference
- `marked` for Markdown

## Requirements

- Node.js 22+ and npm (`better-sqlite3` requires Node 22 or newer)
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

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `OLLAMA_URL` | No | Ollama server URL. Default: `http://127.0.0.1:11434` (see `lib/ollama.ts`) |
| `X1_DB_PATH` | No | SQLite file path. Default: `data/x1chat.db` (see `lib/db.ts`) |
| `X1_RESPONSE_CACHE_TTL_MS` | No | Reply cache TTL in milliseconds. Default: `600000` (10 minutes). `0` disables the cache (see `lib/response-cache.ts`) |
| `X1_MAX_PERFORMANCE` | No | Set to `0` to turn off max-performance request options (all CPU threads, larger batch). Default: on (see `lib/performance.ts`) |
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

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run desktop` | Build if needed, start production, and open the browser |
| `npm test` | Run unit tests (Vitest) |
| `npm run typecheck` | Type check with TypeScript (`tsc --noEmit`) |
| `npm run lint` | Next.js lint |
| `npx tsc --noEmit` | Type check |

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

Open feature stories are in [`docs/stories/`](docs/stories/). They cover user accounts, batched saves, real token counting, chat search, file chat, tool use, branching, auto titles, local-first sync, security hardening, and tests with CI.

Each story has acceptance criteria and implementation notes. Pick one and follow [CONTRIBUTING.md](CONTRIBUTING.md).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before you open a pull request.

## License

No license file has been added yet.
