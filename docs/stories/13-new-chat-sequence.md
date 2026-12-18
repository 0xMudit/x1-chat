# Story 13: Create a chat before its messages

**Size:** Medium
**Depends on:** none
**Status:** Open

## User story

As a user, I want my first message in a new chat to be saved like any other message, so that new chats never lose their first exchange.

## Why this matters

`send()` in `hooks/useGenerate.ts` calls `store.addChat(newChat)` (a fire-and-forget `POST /api/chats`), then immediately pushes the user message with the temporary client chat id and starts generation with that same id. The chat create response later swaps the chat id in the store, so:

- Message `POST`s go to `/api/chats/{tempId}/messages`, which fails because the chat does not exist.
- Streaming updates use the temp id, so they cannot find the chat after the id swap.

The result is a first exchange that often does not save.

## Acceptance criteria

- [ ] `addChat` returns a promise with the real server chat id (or the temp id if the request fails).
- [ ] When a new chat is created in `send()`, the app waits for the server chat id before it pushes messages or calls `/api/chat`.
- [ ] The sidebar, header, and `activeId` use the server chat id.
- [ ] No `Failed to add message` or FK errors appear in the console for a new chat.
- [ ] A slow chat create (for example delayed 2 seconds) still saves the first user message and the assistant reply to the right chat.
- [ ] If chat creation fails, the user sees an error message and no message request is sent with a temporary id.
- [ ] Existing chats keep working with no extra wait.
- [ ] A unit test or a manual checklist for the slow-create case is written in the PR.

## Implementation notes

1. Change `addChat` in `store/index.ts` to `async` and return `Promise<string>`. Keep the optimistic insert so the chat shows at once, then swap the id from the `POST` response as now.
2. In `hooks/useGenerate.ts` `send()`: `chatId = await store.addChat(newChat)` and `store.setActiveId(chatId)` before `pushMessage` and `generate`.
3. In `page.tsx` import, `st.addChat(...)` can ignore the promise, or await it and then `setActiveId`.
4. With story 12 done, the local chat create is only a few milliseconds, so the wait is not visible.

## Files likely touched

- `store/index.ts`
- `hooks/useGenerate.ts`
- `app/page.tsx`
- `types/index.ts` if the store types move

## Out of scope

- Offline queue and retry (story 09)

## Testing

- Open the app, start a new chat, send "hello", wait for the reply, reload. Both messages must be there.
- Throttle the network in DevTools (Slow 3G) and repeat. No 404 or FK errors, messages saved.
- Check the network tab: the message `POST` uses the chat id returned by `POST /api/chats`.

## Definition of done

Acceptance criteria are checked, `npx tsc --noEmit` passes, and the first exchange of a new chat is seen in the database after a reload.
