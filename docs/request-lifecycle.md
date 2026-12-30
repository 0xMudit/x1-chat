# Local Chat Request Lifecycle

This guide traces a local chat message from the composer through streaming inference and SQLite persistence, including cancellation and error paths. All processing stays local by default.

## End-to-end flow

1. **Composer submission** — [`components/Composer.tsx`](../components/Composer.tsx)
   - `handleSubmit` trims input and guards against empty text, an active reply, offline state, or a model change.
   - Attachments, document excerpts (`extract` / `evidence`), or search prefixes are prepared here, then passed to `onSubmit(prompt, images, localOnly)`.
2. **Page wiring** — [`app/page.tsx`](../app/page.tsx)
   - `Home` gets `{ send, stop, regenerate }` from `useGenerate()` and connects `Composer` callbacks to them.
3. **Chat creation & orchestration** — [`hooks/useGenerate.ts`](../hooks/useGenerate.ts)
   - `send(text, images, localOnly)` creates a server chat first via `useStore.getState().addChat(...)` when no saved chat is active, waits for the server UUID, pushes the user message via `pushMessage(chatId, userMsg)`, and calls `run(...)`.
   - `run(...)` registers a per-chat `AbortController` in `jobs`, sets `replyState(chatId, 'running')`, and skips optional online lookups, saved recall, Yuri/browser tools, and memory shortcuts when they do not apply (or when `localOnly` is true).
   - `generate(chatId, ctrl, opts)` builds the context window with `buildContextWindow` and `replyReserve` ([`lib/context.ts`](../lib/context.ts)), strips data-URI prefixes from images, pushes an empty assistant placeholder (or clears the last assistant reply on `regenerate`), waits on `ReplyQueue.acquire(ctrl.signal)` ([`lib/replies.ts`](../lib/replies.ts)), and sends `POST /api/chat`.
4. **Client message persistence (SQLite via API)** — [`store/index.ts`](../store/index.ts)
   - `pushMessage` appends a temporary local ID and chains `POST /api/chats/[id]/messages` onto `messageWrites` so user and assistant rows stay in order; once the server UUID returns, it swaps the ID and replays any queued patch. Temporary chats (`temp-*`) stay in memory only.
   - `updateLastAssistant` updates Zustand immediately for live streaming and batches `PUT /api/chats/[id]/messages/[messageId]` saves via `queueMessageSave` (at most once every `500 ms`).
   - `flushLastAssistant` runs in `finally` to send an immediate final write when a stream completes, stops, or errors.
5. **Streaming API route** — [`app/api/chat/route.ts`](../app/api/chat/route.ts)
   - `POST` checks `content-length` against `MAX_BODY` (`32 MiB`), parses JSON, validates `model`, `messages` (`1..1000`, max `100,000` chars per message), roles, and `images`.
   - `getCanonicalSystemPrompt` ([`lib/prompt-cache.ts`](../lib/prompt-cache.ts)) keeps the system prompt stable and first; `buildContextWindow` trims history to `num_ctx` (capped at `8192`).
   - If `cache !== false`, `getCachedResponse` ([`lib/response-cache.ts`](../lib/response-cache.ts)) replays a cached reply as chunked NDJSON (`X-Response-Cache: hit`). Otherwise the route forwards the request to `${ENGINE}/v1/chat/completions` using `ENGINE`, `activeModel()`, `engineHeaders()`, and `imagePart()` from [`lib/engine.ts`](../lib/engine.ts).
   - Upstream SSE lines (`data: ...`) are transformed into newline-delimited JSON (`application/x-ndjson`) with `X-Prompt-Cache`, `X-Context-Messages`, and `X-Response-Cache` headers.
   - When the stream finishes cleanly (`sawDone && !errored && fullContent`) and caching is enabled, `setCachedResponse` stores the completed reply.
6. **Client stream consumption** — [`hooks/useGenerate.ts`](../hooks/useGenerate.ts)
   - Reads chunks via `r.body.getReader()` + `TextDecoder`, splits on `\n`, parses JSON lines, appends `item.message?.content`, updates the assistant message live, and records `perf` (`tps`, `evalCount`, `promptTokens`, `totalMs`) on the final chunk (`item.done`).
   - Also flushes any trailing line remaining in `buffer` after `ended === true`.
7. **SQLite storage** — [`app/api/chats/[id]/messages/route.ts`](../app/api/chats/%5Bid%5D/messages/route.ts), [`app/api/chats/[id]/messages/[messageId]/route.ts`](../app/api/chats/%5Bid%5D/messages/%5BmessageId%5D/route.ts), [`lib/db.ts`](../lib/db.ts)
   - Both routes validate UUIDs, content length, `stopped`, and `perf` using [`lib/validate.ts`](../lib/validate.ts).
   - `addMessage` and `updateMessage` write directly to SQLite (`WAL` mode, `foreign_keys = ON`) at `X1_DB_PATH` or `data/x1chat.db`.

## Cancellation path

- Clicking **Stop** calls `stop()` in [`hooks/useGenerate.ts`](../hooks/useGenerate.ts), which calls `abort()` on the active chat's `AbortController`.
- On unmount or when a `temp-*` chat is removed, the `useEffect` cleanup/subscription also aborts running jobs.
- If an external Yuri/browser task is active, the `abort` listener calls `cancelResearch()`, `cancelWeb()`, or `cancelTool()`.
- When `fetch` or `reader.read()` throws `AbortError`, `generate` keeps the partial `content`, marks `stopped: true`, and `finally` calls `flushLastAssistant(chatId)` and `persist()`. If aborted before any assistant placeholder existed, `run` appends `'Request stopped.'` with `stopped: true`.
- On the server, `app/api/chat/route.ts` forwards `req.signal` and also aborts its upstream `AbortController` in the `ReadableStream` `cancel()` callback (and after a `300_000 ms` timeout), cancelling the upstream reader.
- Note: [`app/api/stop/route.ts`](../app/api/stop/route.ts) is a separate rate-limited acknowledgement endpoint (`5` requests/minute/IP); actual stream cancellation happens through `AbortController`.

## Error paths

| Stage | Condition | Behavior |
| --- | --- | --- |
| `app/api/chat/route.ts` | `content-length > 32 MiB` | Returns `413 { error: 'Request too large' }` |
| `app/api/chat/route.ts` | Invalid JSON, missing/invalid `model`, `messages`, or `images` | Returns `400` with a specific `{ error }` JSON payload |
| `app/api/chat/route.ts` | Upstream `fetch` throws (engine unreachable or timed out) | Returns `503 { error: 'The built-in model is unavailable. Restart X1 Chat.' }` |
| `app/api/chat/route.ts` | Upstream returns non-OK status | Relays the upstream HTTP status and error message JSON |
| `app/api/chat/route.ts` | Stream chunk includes `chunk.error.message` | Sets `errored = true` (prevents caching) and forwards `error` in the NDJSON line |
| `hooks/useGenerate.ts` | `!r.ok`, missing `r.body`, `item.error`, or stream ends with `!done` | Appends `⚠️ <message>` to the assistant bubble (preserving partial text), sets `stopped: true`, and flushes to SQLite in `finally` |
| `hooks/useGenerate.ts` | `addChat` fails before sending | Appends a local error bubble (`Could not create chat...`) via `appendLocalMessage` |
| `app/api/chats/[id]/messages/route.ts` | Invalid UUID/fields or missing chat | Returns `400` or `404` JSON error; client logs the failure in `store/index.ts` |

## Reproducible walkthrough (synthetic data, no model needed)

1. Run the existing API route suite, which uses synthetic payloads and stubs `fetch`:

   ```bash
   npx vitest run app/api/chat/route.test.ts
   ```

2. Trace a synthetic request through the suite:
   - Input payload: `{ "model": "Qwen3.5-0.8B", "messages": [{ "role": "user", "content": "hi" }] }`.
   - Validation cases reject malformed JSON, empty `messages`, and blank `model` with `400`.
   - Streaming cases return synthetic `data: {...}` SSE chunks from a stubbed `ReadableStream`, transformed into NDJSON lines (`message.content`, `done`, timings) and stored in the response cache.
   - Offline engine cases stub `fetch` to reject, confirming `POST /api/chat` returns `503`.
3. To verify persistence end-to-end with a temporary SQLite file:

   ```bash
   npx vitest run app/api/chats/route.test.ts lib/db.test.ts
   ```
