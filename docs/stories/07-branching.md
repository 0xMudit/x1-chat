# Story 07: Branching conversations

**Size:** Medium
**Depends on:** none
**Status:** Open

## User story

As a user, I want to edit any message and regenerate from there while keeping the old version, so that I can try different directions without losing the first answer.

## Why this matters

Today you can only regenerate the last assistant message (`regenerate()` pops the last message) or start a new chat. If you want to change an earlier question, the rest of the chat is lost. Branching needs a message tree instead of a flat list.

## Current state

- `types/index.ts`: `Chat.messages` is a flat `Message[]`.
- `messages` table has `chat_id`, `role`, `content`, `created_at`, no parent link.
- `store/index.ts` has `popLastMessage` and `updateLastAssistant`.
- `hooks/useGenerate.ts` builds history from `chat.messages` in order.

## Acceptance criteria

- [ ] Each message has an id and a `parentId` (null for the first message in a chat).
- [ ] Each chat remembers the active leaf (or active branch path).
- [ ] The user can edit a user message and send the edited version, creating a sibling branch. The old branch stays.
- [ ] The user can regenerate an assistant message at any point, creating a sibling branch.
- [ ] A branch switcher ("< 2 / 3 >") appears under a message with siblings and switches the visible path.
- [ ] Sending a new message continues from the currently selected leaf.
- [ ] History sent to Ollama is the path from the root to the active leaf only, with the existing context trimming and stable system prompt.
- [ ] Export includes the active branch, and JSON export includes the whole tree so import restores branches.
- [ ] Existing flat chats migrate to a chain of `parentId` links (oldest -> newest).
- [ ] Deleting a message deletes its descendants, or the UI blocks deleting a message with children (pick one and document it).

## Implementation notes

1. Schema: add `parent_id UUID REFERENCES messages(id) ON DELETE CASCADE` and `chats.active_leaf_id UUID`. Add an index on `(chat_id, parent_id)`.
2. Add a helper `getPathToLeaf(messages, leafId)` in `lib/context.ts` (or a new `lib/tree.ts`) that walks parents and returns the ordered messages.
3. Keep `Chat.messages` as the flat list of all messages in the chat for the store, and derive the active path for rendering. Or switch the store to a map by id; pick the smaller change.
4. `useGenerate.ts` should build history from the active path, not the full flat list.
5. UI: add edit and regenerate buttons on messages, and a branch counter under messages with siblings (children of the same `parentId`).
6. Be careful with streaming placeholders and batched saves (story 02): the placeholder must get the right `parentId` before the first save.

## Files likely touched

- `types/index.ts`, `store/index.ts`
- `lib/neon-db.ts`, `lib/context.ts` (or new `lib/tree.ts`)
- `hooks/useGenerate.ts`
- `components/MessageList.tsx`, `components/Composer.tsx`
- `app/page.tsx` (export and import helpers)

## Out of scope

- Visual graph view of the whole tree
- Merging branches

## Testing

- Edit the first user message in a 4-message chat. Both branches must be reachable and the header counts must match.
- Regenerate an assistant message twice. Three siblings must exist; switching must change the reply.
- Refresh, then switch branches. The state must persist.
- Export as JSON, import in a new browser profile, and confirm branches still work.
- Unit tests for `getPathToLeaf` and the migration.

## Definition of done

Acceptance criteria are checked, tests pass, and `npx tsc --noEmit` passes.
