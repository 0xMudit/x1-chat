# Story 01: User accounts and private chats

**Size:** Large
**Depends on:** none
**Status:** Open

## User story

As a visitor, I want to sign in with my own account so that my chats are private and other people cannot read or change them.

## Why this matters

The Neon `chats` and `messages` tables have no owner column. Every API route in `app/api/chats/` returns all rows to anyone who calls it. Anyone who opens the app sees every chat in the database.

## Current state

- `lib/neon-db.ts` creates `chats (id, title, pinned, created_at)` and `messages (id, chat_id, role, content, images, stopped, perf, created_at)`.
- `app/api/chats/route.ts` and the routes under `app/api/chats/[id]/` do not check who is calling.
- The client store (`store/index.ts`) calls the API with plain `fetch`, with no session.

## Acceptance criteria

- [ ] A user can sign up, sign in, and sign out.
- [ ] A session survives a page refresh.
- [ ] `chats` has a `user_id` column that points to the owning user.
- [ ] `GET /api/chats` returns only the signed-in user's chats.
- [ ] Creating, updating, deleting, or reading a chat or its messages checks ownership.
- [ ] A request with no session gets `401`.
- [ ] A request for another user's chat gets `404` (or `403`) and changes nothing.
- [ ] `POST /api/chats/[id]/messages` and `PUT /api/chats/[id]/messages` also check chat ownership.
- [ ] A "Sign in" screen, a sign-out button, and the current user's email or name appear in the UI.
- [ ] Existing chats without an owner are handled: either assigned to the first user or hidden with a migration note.

## Implementation notes

1. Pick an auth method. Good options: a managed auth provider that works with Next.js, or email + password with a secure cookie session. Write the choice in this file.
2. Create a helper such as `requireUser()` in `lib/auth.ts`. It reads the session and returns the user or throws. Use it in every API route.
3. Add a migration to `lib/neon-db.ts`: `ALTER TABLE chats ADD COLUMN user_id TEXT` (or UUID) and an index on `(user_id, created_at)`.
4. Change every query in `lib/neon-db.ts` to take `userId` and add `WHERE user_id = ...`. For messages, join on `chats` and check the owner.
5. Add a sign-in page under `app/` and a session-aware header in `components/Header.tsx` or `components/Sidebar.tsx`.
6. Never trust a user id sent from the client. Always read it from the session.

## Files likely touched

- `lib/neon-db.ts`, new `lib/auth.ts`
- All files under `app/api/chats/`
- `app/page.tsx`, `components/Header.tsx`, `components/Sidebar.tsx`
- `store/index.ts`
- New sign-in page and route handlers

## Out of scope

- Teams, shared chats, roles, and permissions beyond owner-only access
- Account deletion and data export

## Testing

- Create two users. Confirm that each one sees only their own chats.
- Call every chat route without a session and confirm `401`.
- Call routes with the other user's chat id and confirm `404` or `403`.
- Confirm the UI redirects to sign in when the session is missing.

## Definition of done

Acceptance criteria are checked, `npx tsc --noEmit` and `npm run build` pass, and the rules are written in the README.
