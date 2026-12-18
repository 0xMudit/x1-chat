# Story 12: Local SQLite storage for desktop

**Size:** Medium
**Depends on:** none
**Status:** Open

## User story

As a user running X1 Chat on my own PC, I want my chats saved in a local file, so that I do not need a Neon account, my data stays on my machine, and other users never share my database.

## Why this matters

Every query goes to a shared cloud Neon database (`lib/neon-db.ts` with `DATABASE_URL`). For a desktop beta this is wrong: it needs an account and internet, chats live in the cloud, and if one `DATABASE_URL` ships with the app, all users share one database.

`lib/db.ts` already has an unused SQLite schema with `better-sqlite3` (already a dependency).

## Acceptance criteria

- [ ] Chats and messages are saved to a local SQLite file by default. No `DATABASE_URL` is needed.
- [ ] The file is `data/x1chat.db` in the project folder, and `X1_DB_PATH` can override the path.
- [ ] The schema is created on first use, with WAL mode and foreign keys on.
- [ ] All chat and message API routes use the local database and keep the same JSON shapes the client expects.
- [ ] Messages keep stable ordering, even when two messages are saved in the same millisecond.
- [ ] `updateMessage` updates only the given fields and checks that the message belongs to the chat.
- [ ] The Neon layer stays in the repo for cloud use, but the app does not require it.
- [ ] README setup is updated: local DB is the default, Neon is optional.
- [ ] Docker runner has a writable `/app/data` folder and the README shows how to mount a volume for it.
- [ ] Tests can point `X1_DB_PATH` at a temporary file and clean up after themselves.

## Implementation notes

1. Rewrite `lib/db.ts` as the local storage layer with async functions that match the current `lib/neon-db.ts` API: `listChats`, `getChat`, `createChat`, `updateChat`, `deleteChat`, `listMessages`, `addMessage`, `updateMessage`, `deleteMessages`.
2. Resolve the DB path at call time (`process.env.X1_DB_PATH || path.join(process.cwd(), 'data', 'x1chat.db')`) so tests can change it before first use. Export `closeDb()` for tests.
3. Store `created_at` as integer milliseconds. For messages, order by `created_at ASC, rowid ASC`.
4. Use whitelisted columns for `updateChat` and `updateMessage`; never put user text into SQL strings.
5. Add a `getChat` check in `addMessage` so a missing chat returns a clear error.
6. Update route imports from `@/lib/neon-db` to `@/lib/db`.
7. Add `RUN mkdir -p /app/data && chown -R nextjs:nodejs /app/data` to the Dockerfile runner stage.

## Files likely touched

- `lib/db.ts`, all routes under `app/api/chats/`
- `Dockerfile`, `README.md`
- New `lib/db.test.ts` (with story 11)

## Out of scope

- Removing Neon support
- Encrypting the local DB file
- Migrating existing Neon data into SQLite

## Testing

- Delete `.env.local`, start the app, create a chat, send a message, rename the chat, reload. Everything must persist.
- Check that `data/x1chat.db` is created and not committed (it is gitignored).
- Restart the dev server and confirm chats are still there.
- Unit tests with a temp DB: chat CRUD, message add/update/list order, wrong chat id returns false.

## Definition of done

Acceptance criteria are checked, `npx tsc --noEmit` passes, and the app is used once without `DATABASE_URL`.
