# Story 14: One-command desktop launcher

**Size:** Small
**Depends on:** 12 (local storage)
**Status:** Done

## User story

As a user on my own PC, I want one command that builds and starts X1 Chat and opens it in my browser, so that I do not need to learn npm scripts or server commands.

## Why this matters

Today a user must run `npm install`, `npm run build`, then `npm run start` and open the browser by hand. For a desktop beta we need a simple path: one command starts the production server on `http://localhost:3000`, waits until it answers, and opens the default browser.

## Acceptance criteria

- [x] `npm run desktop` starts the production server on port 3000 (or the first free port if 3000 is busy is optional; at least a clear error if the port is busy).
- [x] The launcher builds the app first if `.next` is missing; otherwise it starts the existing build.
- [x] It opens the default browser only after the server answers (check `/api/health` or the root URL).
- [x] It works on Windows, macOS, and Linux (uses `start`, `open`, and `xdg-open`).
- [x] It prints the URL and clear steps: "Keep this window open. Press Ctrl+C to stop."
- [x] Ollama URL defaults to `http://127.0.0.1:11434` and can be changed with `OLLAMA_URL`.
- [x] The local database path defaults to `data/x1chat.db` and the `data` folder is created if missing.
- [x] README has a "Quick start (desktop)" section with: install Ollama, pull a model, `npm install`, `npm run desktop`.
- [x] A native installer (Electron or Tauri) is noted as out of scope and can be a later story.

## Implementation notes

1. Add `scripts/desktop.mjs` (plain Node, no new dependency):
   - Check for `.next/BUILD_ID`; if missing, run `npm run build` with `stdio: 'inherit'`, exit on failure.
   - Ensure `data/` exists.
   - Start `next start -p 3000` as a child process with inherited stdio.
   - Poll `http://127.0.0.1:3000` until it responds (timeout about 30 s), then open the browser with the right command per platform.
   - Forward Ctrl+C to the child and exit cleanly.
2. Add `"desktop": "node scripts/desktop.mjs"` to `package.json` scripts.
3. Keep `PORT` overridable for tests or conflict checks.

## Files likely touched

- New `scripts/desktop.mjs`
- `package.json`
- `README.md`

## Out of scope

- Electron or Tauri desktop window and installers (later story)
- Auto-update
- Starting Ollama automatically

## Testing

- Delete `.next`, run `npm run desktop`, and confirm it builds, starts, and opens the browser.
- Run it again with `.next` present. It must start without rebuilding.
- Run it with port 3000 busy and confirm a clear error.
- Stop it with Ctrl+C and confirm the process exits.

## Definition of done

Acceptance criteria are checked and the launcher is run on at least one OS by the author.
