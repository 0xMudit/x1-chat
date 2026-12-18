# Story 11: Tests and CI

**Size:** Medium
**Depends on:** none
**Status:** Open

## User story

As a contributor, I want automated tests and checks on every push, so that I can change code without breaking the app and reviewers can trust my pull request.

## Why this matters

The repo has no tests and no CI. `npx tsc --noEmit` only checks types; logic bugs like the wrong `PUT` route in story 02 or a broken trim in `lib/context.ts` are only found by hand. Contributors need a fast, clear check before they open a pull request.

## Current state

- `package.json` scripts: `dev`, `build`, `start`, `lint`. No `test` script.
- Pure logic that is easy to test: `lib/context.ts` (`buildContextWindow`, `replyReserve`, `messageTokens`), `lib/prompt-cache.ts` (`getCanonicalSystemPrompt`), `lib/utils.ts` (`autoTitle`, `estimateTokens`, `formatTokenCount`), `lib/markdown.ts` (sanitizer, needs a DOM).
- No `.github/workflows/` folder.
- No test runner installed.

## Acceptance criteria

- [ ] A test runner is installed and documented (for example Vitest, with a jsdom environment for DOM tests). Add `npm test` and `npm run typecheck` (runs `tsc --noEmit`) scripts.
- [ ] Tests exist for `lib/context.ts`: under budget keeps everything, over budget drops oldest, system prompt stays first, newest message is always kept even when too big, `replyReserve` with `predict > 0` and `-1`, image token cost.
- [ ] Tests exist for `lib/prompt-cache.ts`: missing and hit paths, trimmed input, separate models do not collide, LRU eviction at the max size, empty system prompt returns empty without counting a hit.
- [ ] Tests exist for `lib/utils.ts`: `autoTitle` empty, spaces, long input (60 chars); `estimateTokens`; `formatTokenCount`.
- [ ] Tests exist for `lib/markdown.ts` with XSS payloads (align with story 10), run in a DOM environment.
- [ ] API route tests cover validation failures on `POST /api/chat` and the chat/messages routes (bad JSON, missing fields, wrong lengths), and the prompt windowing on the server. Mock Ollama and the database, or use a test database; tests must not need a running Ollama.
- [ ] A GitHub Actions workflow `.github/workflows/ci.yml` runs on `push` and `pull_request`: `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Lint can start as non-blocking if there are existing warnings; say so in the workflow comment.
- [ ] CI passes on `main` and on a pull request from a fork.
- [ ] `CONTRIBUTING.md` and the README list the new test command, and the README scripts table is updated.
- [ ] Tests are fast (under about 30 seconds) and deterministic. No network calls.

## Implementation notes

1. Install Vitest (with `@vitejs/plugin-react` only if you test components) and jsdom. Add a `vitest.config.ts` with the `@/` path alias from `tsconfig.json` so imports work in tests.
2. Put tests next to the code as `*.test.ts`, or in a `tests/` folder; pick one and use it everywhere. Keep pure-logic tests separate from DOM tests so the fast ones do not need jsdom.
3. For API route tests, call the exported route handlers directly with a `Request` and pass params. Fake `lib/neon-db.ts` with `vi.mock` so no database is needed.
4. In CI, set no secrets. Set `DATABASE_URL` to a dummy value only if a test reads it. Never put real keys in the workflow.
5. Check that `npm ci` works from a clean cache. Keep `package-lock.json` committed.
6. Note that `tsconfig.tsbuildinfo` is currently tracked; do not add new build artifacts to git. Removing the tracked file can be a small cleanup in this story.

## Files likely touched

- `package.json`, `package-lock.json`, new `vitest.config.ts` (or test config for another runner)
- New test files: `lib/context.test.ts`, `lib/prompt-cache.test.ts`, `lib/utils.test.ts`, `lib/markdown.test.ts`, `app/api/**/*.test.ts`
- New `.github/workflows/ci.yml`
- `README.md`, `CONTRIBUTING.md`

## Out of scope

- End-to-end browser tests (Playwright) and visual regression tests
- Coverage thresholds (can be added after the first tests land)

## Testing

- Run `npm test` locally and confirm all tests pass with no network and no `DATABASE_URL`.
- Break `buildContextWindow` on purpose and confirm a test fails.
- Open a test pull request and confirm the GitHub Actions check runs and blocks merging when red.

## Definition of done

Acceptance criteria are checked, CI is green on `main`, and the new commands are in the README.
