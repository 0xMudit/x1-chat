# Story 15: Native desktop app (Electron window)

**Size:** Medium
**Depends on:** 12, 14
**Status:** Done

## User story

As a user, I want X1 Chat to open as a real desktop app window on my PC, not as a tab in my browser, so that it feels like a normal app and I do not need to manage a server or a URL.

## Why this matters

Story 14 opened the local server in the default browser. That still shows a browser tab, an address bar, and browser chrome. A desktop app should be its own window with its own icon, start with one command, save data in the user's app-data folder, and close the local server when the window closes.

## Current state

- Next.js app with a local SQLite database (`lib/db.ts`).
- `scripts/desktop.mjs` builds and starts the standalone server, then opens the browser.
- Story 14 is replaced by this story for the desktop path. The browser launcher code is removed.

## Acceptance criteria

- [x] `npm run desktop` opens a native window that shows the X1 Chat app.
- [x] Electron main process starts the bundled Next.js standalone server on a free local port and waits until it answers before loading the window.
- [x] The local server closes when the app quits.
- [x] External links open in the default browser; the app window cannot navigate away from the app.
- [x] The window uses `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- [x] Data path: in development `data/x1chat.db`; in a packaged build, `<userData>/data/x1chat.db` (`X1_DB_PATH` still overrides it).
- [x] One app instance only; a second launch focuses the existing window.
- [x] `OLLAMA_URL` defaults to `http://127.0.0.1:11434`.
- [x] A clear error dialog shows if the server cannot start.
- [x] `npm run dist` is configured with electron-builder (NSIS for Windows, DMG for macOS, AppImage for Linux).
- [x] README explains the desktop start and the data location.

## Implementation notes

1. `desktop/main.cjs`: Electron main process. Pick a free port with `net.createServer().listen(0)`. Spawn the standalone server with `process.execPath` and `ELECTRON_RUN_AS_NODE=1`. Poll the URL until ready. Create a `BrowserWindow` and load the URL. Kill the child in `before-quit`.
2. `scripts/desktop.mjs`: build if `.next/BUILD_ID` or `.next/standalone/server.js` is missing, copy `.next/static` and `public` into `.next/standalone`, then spawn the Electron binary with `desktop/main.cjs`.
3. `package.json`: `"main": "desktop/main.cjs"`, `"dist"` script, and the electron-builder `build` block. Server files go into `extraResources/app` so the packaged app keeps its own Node runtime inside Electron; no system Node is needed.
4. Keep the Docker + web paths working; the app is still a Next.js app inside.

## Files likely touched

- `desktop/main.cjs`
- `scripts/desktop.mjs`
- `package.json`, `.gitignore`, `README.md`, `.github/workflows/ci.yml`

## Out of scope

- Auto-update
- Starting Ollama automatically or bundling Ollama
- System tray and global shortcuts

## Testing

- `X1_DESKTOP_SMOKE=1 npm run desktop` builds, starts the server, loads the window, logs `smoke ok`, and exits cleanly.
- Check the server child stops when the app exits (no leftover `node` process on the port).
- `npm test` and `npm run typecheck` pass.

## Definition of done

Acceptance criteria are checked. The smoke run shows the window loads and exits cleanly.
