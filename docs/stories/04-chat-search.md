# Story 04: Search and retrieval over your chats

**Size:** Large
**Depends on:** 01 (user accounts), 03 (token counting helps limits)
**Status:** Open

## User story

As a user with many chats, I want to search my past chats by meaning, not just by title, so that I can find and reuse old answers.

## Why this matters

The sidebar search only filters chat titles in the browser. If you ask "what did we decide about the database", there is no way to find that message. Meaning-based search needs embeddings (vectors that represent the meaning of text).

## Current state

- `components/Sidebar.tsx` has a title filter.
- Messages are stored in `messages` (Neon Postgres). No vector column or embeddings exist.
- Ollama is already running locally and can make embeddings.

## Acceptance criteria

- [ ] An embeddings model can be selected in settings (or a default is used, such as `nomic-embed-text`). The app shows a clear warning if the model is missing.
- [ ] Each chat message (or a chunk of it) has an embedding stored in Postgres.
- [ ] A search API route takes a query, embeds it, and returns the best matching messages with chat id, message id, a snippet, and a score.
- [ ] Results are limited by the signed-in user (see story 01).
- [ ] The sidebar search shows matching messages when a query is typed (debounced), with a click that opens the chat and scrolls to the message.
- [ ] A backfill path embeds existing messages that have no embedding yet, without blocking the app.
- [ ] If embedding fails or the model is missing, title search still works.
- [ ] Delete chat or message also deletes its embeddings.

## Implementation notes

1. Enable the `pgvector` extension in Neon (`CREATE EXTENSION IF NOT EXISTS vector;`) and add an `embeddings` table: `id`, `message_id`, `chat_id`, `user_id`, `chunk_index`, `content`, `embedding vector(N)`, `created_at`. Choose `N` to match the model (for example 768).
2. Call Ollama's embedding API from a new server route (for example `POST /api/embed` or `/api/embeddings`) with the message text. Chunk long messages (for example 500 to 1000 characters with overlap) and store one row per chunk.
3. Search with cosine distance (`<=>`) ordered ascending, limited to the top 10 or 20. Index with `ivfflat` or `hnsw` once data grows.
4. Generate embeddings after a message is saved (fire and forget), and add a "Re-index" action in settings for backfill.
5. Keep the query short. Embed the query text directly.

## Files likely touched

- `lib/neon-db.ts` (schema and queries)
- New `lib/embeddings.ts`
- New route `app/api/search/route.ts`
- `components/Sidebar.tsx`, `store/index.ts`, `hooks/useGenerate.ts`
- `components/Dialogs.tsx` (settings for the embedding model)

## Out of scope

- Searching attached images
- Sharing or publishing chats

## Testing

- Save two chats with different topics. Search for words that are not in the text but have the same meaning. The right chat must show first.
- Confirm a second user cannot see the first user's results.
- Stop Ollama's embedding model and confirm search does not crash the app.
- Add tests for chunking (short text, long text, overlap).

## Definition of done

Acceptance criteria are checked, tests pass, and search is checked in the browser.
