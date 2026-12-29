# X1 Chat feature stories

This folder holds the roadmap for X1 Chat. Each file is one story with a user story, acceptance criteria, and implementation notes.

To claim a story, open a GitHub issue or comment on the existing issue. Then follow [CONTRIBUTING.md](../../CONTRIBUTING.md).

[Desktop feature stories and release checks](../desktop-feature-stories.md) cover the current desktop experience and the local personal chat branch.

## Story list

| # | Story | Size | Depends on | Status |
| --- | --- | --- | --- | --- |
| [01](01-user-accounts.md) | User accounts and private chats | Large | — | Open |
| [02](02-batched-streaming-saves.md) | Batched saving during streaming | Medium | — | Done |
| [03](03-real-token-counting.md) | Real token counting and old-turn summaries | Medium | — | Open |
| [04](04-chat-search.md) | Search and retrieval over your chats | Large | 01, 03 | Open |
| [05](05-file-chat.md) | Chat with your files (RAG) | Large | 04 | Open |
| [06](06-tool-use.md) | Safe tool use | Large | 01 | Open |
| [07](07-branching.md) | Branching conversations | Medium | — | Open |
| [08](08-auto-title.md) | Auto title and summary | Small | — | Open |
| [09](09-local-first-sync.md) | Local-first sync and fast load | Medium | — | Open |
| [10](10-security-hardening.md) | Security hardening | Medium | 01 | Done (desktop beta) |
| [11](11-tests-and-ci.md) | Tests and CI | Medium | — | Done |
| [12](12-local-sqlite-storage.md) | Local SQLite storage for desktop | Medium | — | Done |
| [13](13-new-chat-sequence.md) | Create a chat before its messages | Medium | — | Done |
| [14](14-desktop-launcher.md) | One-command desktop launcher (browser) | Small | 12 | Superseded by 15 |
| [15](15-electron-desktop.md) | Native desktop app (Electron window) | Medium | 12, 14 | Done |
| [16](16-native-performance.md) | Native acceleration (C/C++/Go/Rust) spike | Large | 11 | Open |
| [17](17-startup-preflight.md) | Startup preflight (Ollama and model setup) | Medium | 15 | Done |
| [18](18-premium-ui.md) | Premium UI refresh | Medium | 15 | Done |
| [19](19-apple-shadcn-ui.md) | Apple-style dark UI with shadcn/ui components | Medium | 18 | Done |
| [20](20-caching-and-streaming.md) | Caching and streaming | Medium | 02, 12 | Done |
| [21](21-max-performance.md) | Max performance mode (use all PC resources) | Medium | 15, 17 | Done |

Size is a rough guide: Small is a few hours, Medium is a few days, Large is a week or more.

## Status values

- **Open**: no one is working on it yet
- **In progress**: someone claimed it and has an open pull request or issue
- **Done**: merged into `main`

When you finish a story, tick its acceptance criteria and change its row to **Done**.

## Suggested order

If you are new to the codebase, start with **11 (Tests and CI)**, then **02 (Batched saves)**, **08 (Auto title)**, or **09 (Local-first sync)**.

## Desktop beta gaps

The desktop beta (X1 Chat on a user's own PC) needs these stories first:

1. **12 (Local SQLite storage)** replaces the shared cloud database for desktop use.
2. **13 (Create a chat before its messages)** fixes data loss on the first exchange of a new chat.
3. **02 (Batched saves)** stops one database write per streamed token.
4. **14 and 15 (Desktop app)** give a one-command native desktop window (Electron).
5. **10 (Security hardening)** input validation, image limits, and safe Markdown.
6. **11 (Tests and CI)** protects the beta from regressions.

**01 (User accounts)** matters only for a shared cloud deployment. On a desktop install, story 12 gives each user their own local database.
