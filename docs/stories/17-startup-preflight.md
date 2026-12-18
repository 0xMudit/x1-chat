# Story 17: Startup preflight (Ollama and model setup)

**Size:** Medium
**Depends on:** 15
**Status:** Done

## User story

As a user, I want X1 Chat to check its requirements when it starts and fix what it can, so that I do not have to start Ollama or pull a model myself.

## Why this matters

The desktop app needs Ollama and at least one local model. Before this story, the app opened a window that showed "Not connected" and the user had to know why. Also the app shipped with Electron 33 (Node 20), and `better-sqlite3` 13 needs Node 22+, so the first database call crashed the local server.

## Acceptance criteria

- [x] App starts only after checking that Ollama answers at `OLLAMA_URL/api/tags`.
- [x] If Ollama is not running, the app tries to start it (`ollama serve` from `OLLAMA_BIN`, the default install paths, or PATH) and waits up to 20 seconds.
- [x] If Ollama still does not answer, a dialog explains the problem and offers to open the Ollama download page, or quit.
- [x] If Ollama has no models, a dialog asks to download `llama3.2` (about 2 GB) in one click. A small setup window shows download progress.
- [x] If the download fails, a clear error dialog is shown and the app quits.
- [x] The selected model is saved in localStorage (`qqchat.model`) and restored on the next start; if it is missing, the first available model is selected and saved.
- [x] Electron is upgraded to 45 (Node 24), so `better-sqlite3` works inside the bundled local server.
- [x] No startup dialog appears when Ollama is running and a model exists.

## Implementation notes

- All checks live in `desktop/main.cjs` before `startServer()`: `ensureOllama()` then `ensureModel(tags)`.
- `getJson()` uses the Node `http` module with a timeout.
- The setup window uses inline HTML and `executeJavaScript()` to update the status line; no preload or IPC needed.
- `OLLAMA_BIN` can point to a custom Ollama binary.

## Files likely touched

- `desktop/main.cjs`
- `store/index.ts`
- `package.json` (Electron version)

## Out of scope

- Auto-updating Ollama
- Choosing a custom model download other than `llama3.2`

## Testing

- With Ollama stopped, start the app: it starts Ollama and opens the window.
- With `OLLAMA_URL=http://127.0.0.1:9`, start the app: the "Ollama is required" dialog appears.
- With models present, the app opens with no dialog and `/api/chats` answers from the local SQLite DB.
- `X1_DESKTOP_SMOKE=1 npm run desktop` logs `smoke ok`.

## Definition of done

Acceptance criteria are checked and the smoke run passes.
