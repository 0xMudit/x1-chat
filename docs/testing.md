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
2. Keep tests deterministic and offline: use synthetic IDs/data, temporary SQLite paths for database tests, and avoid real network calls.
3. Run a single file while iterating:

   ```bash
   npx vitest run lib/validate.test.ts
   ```

## Website tests

`website/tests/android.cjs` transpiles `website/lib/android.ts` with `typescript` and runs 12 release feed assertions. From the repository root (or inside `website/` with dependencies installed):

```bash
node website/tests/android.cjs
```

## Optional Windows Yuri & speech checks

On Windows x64 with an installed English speech recognizer:

- **Voice regressions** (synthetic WAV files, no microphone recording):

  ```bash
  X1_TEST_SPEECH=1 npm test -- --maxWorkers=2
  ```

- **Yuri scripts**:

  ```bash
  node scripts/test-yuri-voice.cjs
  node scripts/test-yuri-window.cjs
  node scripts/test-yuri-tasks.cjs
  ```

See [CONTRIBUTING.md](../CONTRIBUTING.md) and [docs/windows-compatibility.md](windows-compatibility.md) for the full desktop checklist.
