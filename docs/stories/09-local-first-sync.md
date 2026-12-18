# Story 09: Local-first sync and fast load

**Size:** Medium
**Depends on:** none
**Status:** Open

## User story

As a user, I want the app to load fast and keep working when I go offline, so that I do not wait for one request per chat and I do not lose edits.

## Why this matters

`hydrate()` in `store/index.ts` calls `GET /api/chats`, then loops over every chat and calls `GET /api/chats/{id}/messages` one by one. A user with 50 chats makes 51 requests on every page load, one after another. That is the N+1 problem.

The app also saves every change with a "fire and forget" request and ignores failures. If the network drops, the change is lost on refresh with no warning.

## Acceptance criteria

- [ ] Page load makes one request for chats and messages (for example `GET /api/chats?include=messages` or `GET /api/sync?since=...`), not N+1.
- [ ] The batched endpoint returns chats with their messages ordered correctly (no message ordering bug from a join).
- [ ] `hydrate()` uses the batched endpoint and falls back to localStorage if it fails.
- [ ] Writes that fail because the browser is offline are kept in a local queue and retried when the browser comes back online.
- [ ] The UI shows an offline or "unsynced changes" indicator, and clears it after a successful retry.
- [ ] Temporary client ids (from `uid()`) map to real server ids without duplicate chats. A chat created offline is not created twice when it syncs.
- [ ] Concurrent edits from two tabs or devices follow a written rule (for example last write wins per field, or the server keeps a `updated_at` version and rejects stale writes with `409`). The rule is documented in this file.
- [ ] Failed saves show a visible message; they are not only logged to the console.
- [ ] Optional: use `updated_at` cursors so a second load only downloads changes.

## Implementation notes

1. Add `include=messages` support to `GET /api/chats` (or a new `/api/sync` route). Fetch chats and messages in two queries total, then group messages by `chat_id` in memory. Preserve `ORDER BY created_at, id`.
2. Store new chats created while offline with a local id and an `isLocal` marker. On sync, `POST` them and replace the id in the store and queue.
3. Build a tiny outbox in `lib/sync.ts`: an array of operations (`createChat`, `updateChat`, `deleteChat`, `addMessage`, `updateMessage`) saved to localStorage. Flush it in order when `navigator.onLine` is true; stop on `401` and ask for sign in (story 01).
4. Add an `updated_at` column (or a `version` integer) to `chats` and `messages` if you choose optimistic concurrency. Return `409` on stale versions and let the client re-fetch and merge.
5. Keep story 02 in mind: batched streaming saves reduce writes, and the outbox can hold the final save.

## Files likely touched

- `store/index.ts`, new `lib/sync.ts`
- `app/api/chats/route.ts` (or new `app/api/sync/route.ts`)
- `lib/neon-db.ts`
- `components/Header.tsx` (sync status indicator)

## Out of scope

- Real-time sync between open tabs or devices (WebSocket or polling)
- Full offline chat generation with Ollama (generation runs locally anyway, but this story only covers chat data)

## Testing

- Create 20 chats with messages. Reload and count network requests to the API: must be 1 (plus static files), not 21.
- In DevTools, switch to Offline. Rename a chat and send a message. The UI shows unsaved changes. Go back Online and confirm the server receives them once.
- Create a chat offline, then open the app in another tab after syncing: no duplicate chat.
- Fire two edits to the same chat from two tabs; confirm the documented conflict rule applies.
- Unit tests for the outbox order and the temp-id replacement.

## Definition of done

Acceptance criteria are checked, tests pass, and the conflict rule is written in this file.
