# Testing Guide

This guide explains where tests live in X1 Chat and how to run or add tests for each layer of the repository.

## Running checks

From the repository root:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Root unit tests use **Vitest** (`vitest.config.ts`) and run in the `node` environment by default without needing a model file or microphone. `website/` is excluded from the root Vitest config.

### Required CI check name

The workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`name: CI`) defines a single job with identifier `check` and no custom `name:` field, so GitHub Actions reports its status check as **`check`**.

- **Branch protection:** If branch protection rules require this check, renaming the `check:` job key (or adding a different `name:` to it) changes the reported status name. Pull requests will stay blocked waiting for the old name until branch protection is updated to match the new check name.
- **Keep PR runs fast:** The workflow sets `cancel-in-progress: true` for pull requests, `contents: read` permissions, and `timeout-minutes: 20`. Review branch protection whenever you change the `jobs:` identifier or split `check` into multiple jobs.

## Test layout

| Location | Layer | Notes |
| --- | --- | --- |
| `app/api/**/*.test.ts` | API routes | Route handler tests (`chat`, `chats`, `health`, `models`, `preload`) using mocked engines or temporary SQLite databases |
| `components/*.test.ts` | UI & hooks | Component/workspace tests (`home-workspace`, `settings-page`, `usePlugins`) |
| `lib/*.test.ts` | Core logic | Pure helper tests (`categories`, `context`, `markdown`, `performance`, `prompt-cache`, `replies`, `response-cache`, `utils`, `validate`) and SQLite tests (`db.test.ts`) |
| `desktop/*.test.ts` | Electron & Yuri | Packaging, updater, engine, browser, connection, web-task, and Yuri unit tests |
| `website/tests/android.cjs` | Website | Standalone Node script verifying Android beta release feed selection |
| `scripts/test-yuri-*.cjs` | Desktop integration | Interactive Windows scripts for Yuri window, task, and voice checks |

## Adding a new test

1. Place root tests beside the file you are changing using the `*.test.ts` suffix (Vitest picks them up automatically via `include: ['**/*.test.ts']` in `vitest.config.ts`).
2. Keep tests deterministic and offline. Use synthetic data and never include real credentials. Stub network calls and the model engine.
3. Run a single file while iterating:

   ```bash
   npx vitest run lib/validate.test.ts
   ```

### Examples

- **Route** — In [the chats suite](../app/api/chats/route.test.ts), create a chat and call the list handler. Assert that the returned ID matches the new chat. Use a fresh temporary `X1_DB_PATH` per test, close the database before switching paths, then close and remove the fixture in teardown. To simulate an offline engine, follow [the chat route tests](../app/api/chat/route.test.ts) and stub the engine request with `vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))`. Restore globals after each test.
- **Library** — In [the validation suite](../lib/validate.test.ts), add a malformed ID case using `expect(isUuid('short')).toBe(false)`. Keep pure helpers independent of the database and UI.
- **Component** — Start a DOM test with `// @vitest-environment jsdom` on the first line. Mount the component inside React’s `act`, then unmount and restore any stubs in teardown.

## Markdown code scrolling

In one reply, show two fenced code blocks, one with a long line and one
with a short line. Narrow the chat until only the long line needs horizontal
scrolling. Check that only that block shows **↔ Scroll**, Tab to it and use
the arrow keys. Copy the code and check that the full line is unchanged.
Widen the chat until both lines fit and check that the hint disappears.

## Sidebar keyboard check

In a disposable workspace, save two chats and give one a long title that mixes
scripts, such as Japanese, Greek, and Arabic. Use Tab to focus that chat in the
sidebar. The title should wrap in the row while focus is there, and the active
chat should stay selected. Tab to the next control and check that the title
returns to one line.

## Sidebar search keyboard check

In a disposable workspace, search for one of two saved chats. Tab to **Clear
search** and press Enter. The full list should return, and the caret should be
in **Search chats** so you can type another query immediately.
## Exact phrase search

Save chats titled `Red bicycle notes` and `Red folding bicycle notes`. Search
for `"red bicycle"` in the sidebar. Only `Red bicycle notes` should appear.
Search for `folding` without quotes to confirm ordinary search still finds the
second title.

## Website tests

[The Android feed suite](../website/tests/android.cjs) transpiles `website/lib/android.ts` with TypeScript. For example, pass a synthetic draft release to `selectAndroid` and assert that the result matches the fallback. Run these commands from the repository root. Inside `website/`, use `node tests/android.cjs` instead.

```bash
npm ci --prefix website
node website/tests/android.cjs
```

## Optional Windows Yuri & speech checks

On Windows x64 with an installed English speech recognizer:

- **Voice regressions** (synthetic WAV files, no microphone recording):

  ```powershell
  $env:X1_TEST_SPEECH = '1'
  try { npm test -- --maxWorkers=2 } finally { Remove-Item Env:X1_TEST_SPEECH }
  ```

- **Yuri scripts**:

  ```bash
  node scripts/test-yuri-voice.cjs
  node scripts/test-yuri-window.cjs
  node scripts/test-yuri-tasks.cjs
  ```

See [CONTRIBUTING.md](../CONTRIBUTING.md) and [docs/windows-compatibility.md](windows-compatibility.md) for the full desktop checklist.

## Desktop performance checks

Use a disposable Windows profile, a copy of the production server build, and the same model, CPU or GPU setting, and test chat for both versions. Keep other heavy tasks idle. Record the median of at least three launches per version and distinguish the first download from repeat launches.

- **Startup** — Measure process launch to editable prompt after history hydration, then to a successful model health check. The renderer exposes `x1-history-ready` and `x1-model-ready` performance marks relative to page navigation. Include process launch time separately. Confirm the sunrise window has no input or console, then enter a draft in the main workspace while the local engine is loading, confirm it survives, and confirm local send stays unavailable until startup succeeds. Also close during startup and check that no model or server process is left behind.
- **Long chats** — Import 10,000 alternating text messages into a test profile. Open the conversation, scroll in both directions, find a message near the start, jump to the latest reply, and copy a formatted answer. Check for at most 60 mounted message articles outside printing. Use a shorter fixture for print preview and verify that the first and last messages are included.
- **Streaming** — Hold a local response open, select a test API in a different chat, and check that it can reply independently. Use a mock provider to inspect the request for unrelated local text. Stop a streaming answer and verify that late updates never replace the stopped state.
- **Memory** — With automatic idle release enabled, send a short prompt and leave X1 inactive for the full configured interval. Record CPU and memory across the entire process tree. Ask another question and time the wake-up. Repeat with the explicit keep-in-memory setting to verify the override.
- **Yuri** — Set `X1_TEST_SPEECH=1` on Windows for generated WAV checks. For live voice testing, measure the first turn separately from follow-ups. Check that preparing a recognizer does not access the microphone, and that ending the session drops any prepared worker.

The automated tests for these paths include `desktop/performance.test.ts`, `desktop/yuri-speech.test.ts`, `components/MessageList.test.ts` and `lib/chat-performance.test.ts`. Elapsed times depend on the device and are measured separately from the automated pass criteria.
