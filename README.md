# X1 Chat

A private, local AI chat app. It talks to [Ollama](https://ollama.com) on your machine and saves chats in [Neon](https://neon.tech) (PostgreSQL).

## Features

- Streaming replies from local Ollama models
- Chat history in Neon Postgres, with localStorage fallback
- Image attachments
- Markdown rendering with an HTML allowlist
- Context window trimming to fit `num_ctx`
- System prompt prefix cache (`lib/prompt-cache.ts`)
- Export chat as Markdown or JSON, import from JSON
- Keyboard shortcuts, dark/light theme, responsive sidebar
- Speed stats (tokens per second) while generating

## Tech stack

- Next.js 14 (App Router), React 18, TypeScript (strict)
- Tailwind CSS and inline styles
- Zustand for client state
- Neon serverless Postgres (`@neondatabase/serverless`)
- Ollama for model inference
- `marked` for Markdown

## Requirements

- Node.js 18+ and npm
- Ollama running at `http://127.0.0.1:11434` with at least one model pulled (for example `ollama pull llama3.2`)
- A Neon project and its connection string

## Getting started

```bash
git clone https://github.com/0xMudit/x1-chat.git
cd x1-chat
npm install
```

Create `.env.local` in the project root:

```env
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
```

Tables are created on the first database call (`lib/neon-db.ts`).

Start the app:

```bash
npm run dev
```

Open http://localhost:3000.

Open the app in a browser that can reach Ollama on `127.0.0.1:11434`. If Ollama is not running, the app shows "Not connected".

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string |
| `OLLAMA_URL` | No | Ollama server URL. Default: `http://127.0.0.1:11434` (see `lib/ollama.ts`) |

## Docker

Build the image:

```bash
docker build -t x1-chat .
```

Run it:

```bash
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require" \
  -e OLLAMA_URL="http://host.docker.internal:11434" \
  x1-chat
```

Inside a container, `127.0.0.1` is the container, not your machine. On Docker Desktop (Windows and macOS), use `http://host.docker.internal:11434` to reach Ollama on the host. On Linux, use the host IP or add `--add-host=host.docker.internal:host-gateway`.

The image uses Next.js standalone output and runs as a non-root user on port 3000.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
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
hooks/useGenerate.ts   Sending, streaming, stop and regenerate logic
lib/
  context.ts           Context window trimming and reply reserve
  prompt-cache.ts      Server-side system prompt cache
  neon-db.ts           Neon Postgres queries and table setup
  db.ts                Legacy SQLite helper (not used by the app)
  markdown.ts          Markdown renderer with HTML allowlist
  utils.ts             Small helpers
store/index.ts         Zustand store (chats, settings, theme)
types/index.ts         Shared TypeScript types
docs/stories/          Feature stories and roadmap
public/                Icons and web manifest
```

## API routes

| Route | Purpose |
| --- | --- |
| `POST /api/chat` | Stream a reply from Ollama |
| `GET /api/models` | List Ollama models |
| `POST /api/stop` | Stop generation |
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
