# Story 02: Batched saving during streaming

**Size:** Medium
**Depends on:** none
**Status:** Done

## User story

As a user, I want my reply saved while it streams without hundreds of database writes, so that replies are safe after a refresh and the database stays fast.

## Why this matters

In `store/index.ts`, `updateLastAssistant` sends a `PUT` request on every streamed chunk (see `hooks/useGenerate.ts`, which calls `useStore.getState().updateLastAssistant(...)` inside the read loop). A 500-token reply means about 500 writes.

Fixed: the store sent `PUT /api/chats/{chatId}/messages/{messageId}` but that route did not exist, so streaming updates failed with `404`. The `[messageId]` route now exists, messages get their server id from the create response, patches that arrive during creation are queued, `updateMessage` uses a valid query, and the create route accepts empty placeholder content. Saves are now batched once every 500 ms with an immediate flush at the end, stop, or error.

## Acceptance criteria

- [x] The assistant placeholder is created on the server and gets a real message id.
- [x] During streaming, updates are saved at most once every 500 ms (or every N tokens), plus one final save when the reply ends, stops, or errors.
- [x] The `404` endpoint mismatch is fixed: added `app/api/chats/[id]/messages/[messageId]/route.ts` and the store uses it everywhere.
- [x] If the stream is stopped or the browser closes, the content received so far is saved.
- [x] After a refresh mid-stream, the partial reply is shown. A user can regenerate it.
- [x] A failed save does not break generation; log it and retry the final save once.
- [x] The hook and store no longer send one `PUT` per chunk.
- [x] The number of writes for a reply is 3 to 5, not one per token.

## Implementation notes

1. Add a small throttle/debounce helper in `lib/utils.ts` (trailing save every 500 ms, cancel on flush).
2. Keep a ref in `hooks/useGenerate.ts` for the pending content and the message id. On each chunk, update the store UI immediately (no network), and schedule a throttled save.
3. On stream end, stop, `AbortError`, and error paths, flush the latest content with `stopped` and `perf`.
4. Make the placeholder creation return the server message id (POST already returns the created message). Store that id on the placeholder so later saves target it.
5. On hydrate, mark messages that have `content` and no `stopped` flag as normal. There is no separate "streaming" state in the database; a partial reply after refresh is just the saved content.

## Files likely touched

- `store/index.ts`
- `hooks/useGenerate.ts`
- `lib/utils.ts`
- `app/api/chats/[id]/messages/route.ts` (and a new `[messageId]` route if you choose that path)

## Out of scope

- Resuming generation from the server after refresh
- WebSocket or SSE push updates between tabs

## Testing

- Send a prompt that produces a long reply. Watch the network tab: writes must be about one per 500 ms, not one per token.
- Stop a reply halfway. Refresh. The partial reply must still be there.
- Check the server logs during streaming: no `404` responses.
- Add a unit test for the throttle helper.

## Definition of done

Acceptance criteria are checked, `npx tsc --noEmit` passes, and the behavior is checked in the browser with Ollama running.
