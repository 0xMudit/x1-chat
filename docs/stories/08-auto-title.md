# Story 08: Auto title and summary

**Size:** Small
**Depends on:** none
**Status:** Open

## User story

As a user with many chats, I want chat titles that describe the topic, so that I can find the chat I need in the sidebar.

## Why this matters

`autoTitle` in `lib/utils.ts` just trims the first 60 characters of the first message. A title like "Can you help me fix the data…" is not useful.

## Current state

- `lib/utils.ts`: `autoTitle(text)` returns `text.replace(/\s+/g, ' ').trim().slice(0, 60) || 'New chat'`.
- `hooks/useGenerate.ts` calls it when a new chat is created, if `settings.autoTitle` is true.
- The user can rename a chat from the sidebar (check `components/Sidebar.tsx`), and titles are saved with `updateChat`.

## Acceptance criteria

- [ ] After the first assistant reply, the app asks a small model (selected in settings or the same model with low `num_predict`) for a title of 3 to 6 words and at most 60 characters.
- [ ] The generated title replaces the placeholder title only if the user has not renamed the chat by hand.
- [ ] The title call has a short timeout (for example 10 s) and runs after the reply finishes, so it never delays streaming.
- [ ] If the title call fails, times out, or returns empty or too long text, the existing `autoTitle` fallback is used and no error is shown.
- [ ] If `settings.autoTitle` is false, no title call is made.
- [ ] The new title is saved to the database and updated in the sidebar without a refresh.
- [ ] Optional: a streaming chats list shows a subtle "generating title" state, or just updates when ready.
- [ ] Unit tests cover: normal title, title with quotes or newlines, overly long output, failed call fallback.

## Implementation notes

1. Add a server route such as `POST /api/title` (or reuse `POST /api/chat` with small options). Give it the first user message and first assistant reply (truncated to a safe size) and a system prompt like "Write a short title, 3 to 6 words, title case, no quotes."
2. Clean the output: strip quotes, take the first line, collapse whitespace, slice to 60 characters.
3. Call it from `hooks/useGenerate.ts` after generation finishes and after the reply is saved. Use `updateChat(chatId, { title })`.
4. Track a `titleEdited` flag (client) or compare against the old auto title so a manual rename is never overwritten.
5. Respect story 02: run title generation only after the streaming save is done.

## Files likely touched

- New `app/api/title/route.ts` (or reuse the chat route)
- `hooks/useGenerate.ts`, `lib/utils.ts`
- `store/index.ts` (title update)
- `types/index.ts` if a flag is added

## Out of scope

- Generating titles for existing chats in bulk (could be a follow-up)
- Summaries of long chats in the sidebar

## Testing

- Send a first message. The sidebar title becomes a short meaningful title within a few seconds of the reply.
- Rename the chat while the title is generating. The manual name must stay.
- Point the title model at a missing model. The chat must still work and keep the fallback title.
- Unit tests for the title cleaner.

## Definition of done

Acceptance criteria are checked, unit tests pass, and `npx tsc --noEmit` passes.
