# Story 16: Native acceleration (C/C++/Go/Rust) for hot paths

**Size:** Large (spike: Small)
**Depends on:** 11
**Status:** Open (analysis only; not needed for desktop beta)

## User story

As a user with very long chats and many messages, I want the app to use less memory and react faster, so that it stays smooth on older PCs.

## Why this matters and why it is not first

The app has a few CPU-heavy paths: streaming NDJSON parsing, context token counting, Markdown rendering, and SQLite reads/writes. It is tempting to rewrite these in C, C++, Go, or Rust. But first check what is actually slow.

- **SQLite is already C.** `better-sqlite3` runs native C code and is the fastest part of the stack. Moving it to Rust or Go would not help.
- **The real wait is Ollama.** Generation speed depends on the model and GPU, not on the Node code. Native helpers will not make replies faster.
- **Native addons make desktop installs fragile.** Prebuilt binaries are needed for each OS, Node/Electron version, and CPU. A missing binary breaks the app for users. Go and Rust services add a second process to start and stop.
- **Memory on the client is dominated by React and the message list**, not by parsing or the DB.

## Current state

- Token estimate: `lib/context.ts` (characters / 4).
- Streaming parser: `hooks/useGenerate.ts` and `app/api/chat/route.ts` (string split on newline).
- Markdown: `marked` + DOM allowlist in `lib/markdown.ts`.
- Storage: `lib/db.ts` with `better-sqlite3` (C native addon, `node-addon-api`).
- Dev machine has Go and Rust installed; CI and user PCs may not.

## Acceptance criteria (spike first)

- [ ] Measure before changing anything: add a small benchmark script (no UI) for (a) 10 MB of NDJSON chunks, (b) `buildContextWindow` on 500 messages, (c) `renderMarkdown` on a 50 KB reply, (d) 1000 SQLite message inserts.
- [ ] Write the numbers in this story. Show the slowest path.
- [ ] Only if a path is clearly slow (for example over 50 ms or heavy memory): prototype that one path in Rust (compiled to WASM or a prebuilt native addon via napi-rs) or Go (HTTP sidecar or WASM). Keep the existing JS path as a fallback.
- [ ] Prototype must ship prebuilt binaries for Windows, macOS, and Linux, with no compiler needed on the user's PC.
- [ ] Measure again and show the before/after. Remove the prototype if the win is small or the install risk is high.
- [ ] No change that breaks `npm run desktop`, `npm run dist`, Docker, or CI.

## Good candidates if the benchmark says yes

1. **Rust + WASM tokenizer** for exact token counting (replaces the characters / 4 estimate in story 03). WASM works in browser and Node without native binaries.
2. **Rust + WASM Markdown renderer** with a safe allowlist (replaces `marked` in the client bundle).
3. **Go sidecar** only for an offline document indexer (story 05), not for chat.

## Out of scope

- Rewriting the Next.js app in Go or Rust
- Moving the database off SQLite
- Optimizing Ollama itself

## Definition of done

Benchmark numbers are recorded, and either a measured improvement is merged behind a fallback or the story is closed with the data showing why native code is not worth it yet.
