# Story 05: Chat with your files (RAG)

**Size:** Large
**Depends on:** 04 (chat search builds the embedding pipeline)
**Status:** Open

## User story

As a user, I want to upload PDFs or text files to a chat and ask questions about them, so that I get answers from my documents with sources.

## Why this matters

Right now you can attach images, but not documents. People want to drop a contract, a paper, or notes and ask questions. This uses the same base as story 04: parse, chunk, embed, retrieve. Then the model answers with the retrieved chunks in its context window.

## Current state

- `components/Composer.tsx` accepts `image/*` files and stores base64 images in messages.
- No file upload route, no document storage, no parsing library.
- Story 04 adds embeddings and a vector table. Reuse it here.

## Acceptance criteria

- [ ] A user can attach `.txt`, `.md`, and `.pdf` files up to a configurable size (for example 10 MB each, 5 files per chat).
- [ ] Files of other types are rejected with a clear message, on client and server.
- [ ] An upload route stores each file, parses text, chunks it, and stores embeddings linked to the chat (and user, once story 01 lands).
- [ ] When the user sends a message, the app embeds the question, finds the top matching chunks for that chat, and includes them in the prompt in a labeled section.
- [ ] The answer shows source citations: file name, page or chunk, and a collapsible view of the cited text.
- [ ] If no chunks match, the model is told there are no relevant files and answers normally.
- [ ] A user can see attached files in the chat and delete one. Deletion removes its chunks and embeddings.
- [ ] Parse or embedding failures show an error and do not block other files.
- [ ] Large files do not freeze the UI; processing runs on the server.

## Implementation notes

1. Add a document upload route under `app/api/files/` (multipart form data). Validate size, type, and file count before reading the whole body.
2. Use a PDF text extractor library for parsing. If a PDF is scanned (image only), say so; OCR is out of scope.
3. Reuse the chunker and embedding helper from story 04. Store `documents` and `document_chunks` rows (with `chat_id`, `user_id`, `file_name`, `chunk_index`, `content`, `embedding`).
4. Add retrieval to `hooks/useGenerate.ts` or the chat route: before sending, fetch top-k chunks for the active chat, then add a system-like section "Relevant file excerpts" with numbered sources.
5. Keep citations stable: store source ids in the prompt and tell the model to cite them like `[1]`.
6. Do not put file bytes in localStorage. Keep them in Postgres, or use object storage if files get big.

## Files likely touched

- `components/Composer.tsx`, `components/MessageList.tsx`, `components/Dialogs.tsx`
- `hooks/useGenerate.ts`, `store/index.ts`, `types/index.ts`
- New routes under `app/api/files/`
- `lib/neon-db.ts`, `lib/embeddings.ts`
- `app/api/chat/route.ts` (accept the document context or build it client-side)

## Out of scope

- OCR for scanned PDFs, spreadsheets, and slide decks (can be follow-up stories)
- Vector search across files from different chats

## Testing

- Upload a 1 MB text file and ask a question only that file can answer. Confirm the answer cites the file.
- Upload an unsupported file and confirm it is rejected.
- Upload a broken PDF and confirm a clear error while other files still work.
- Delete a file and confirm the next answer no longer cites it.
- Unit tests for chunking and file type validation.

## Definition of done

Acceptance criteria are checked, tests pass, and `npx tsc --noEmit` and `npm run build` pass.
