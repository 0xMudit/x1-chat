# X1 Chat

**Chat with a local model. Ask Yuri to help across Windows apps.** Draft a reply, ask about an image or move text between two windows you approve. Local chat works without an account, API key or Ollama.

[Windows Beta 37](https://x1-chat-0x-mudit.vercel.app/download) · [Android Beta 2](https://x1-chat-0x-mudit.vercel.app/download#android) · [Build from source](#build-from-source-on-windows-x64) · [Roadmap](https://x1-chat-0x-mudit.vercel.app/roadmap) · [Discussions](https://github.com/0xMudit/x1-chat/discussions)

[![Watch Hey Yuri, a 30-second Windows demo](website/public/yuri-poster.jpg)](https://x1-chat-0x-mudit.vercel.app/#watch-yuri)

[Watch Yuri in 30 seconds](https://x1-chat-0x-mudit.vercel.app/#watch-yuri) · [Read the captions](website/public/yuri.en.vtt) · [Try the Windows shortcuts](#yuri-shortcuts) · [Read the Yuri guide](docs/yuri.md)

X1 Chat runs locally on Windows. First launch downloads about 615 MiB for Qwen3.5 0.8B and image support. Existing installations reuse both files through the built-in updater. Chat history stays in a local SQLite database.

[Code signing policy](docs/code-signing.md) · [Windows privacy policy](docs/privacy.md)

## Make your first contribution

Start with [a screen reader label for Yuri](https://github.com/0xMudit/x1-chat/issues/331), [a hint for file attachments](https://github.com/0xMudit/x1-chat/issues/536) or [a model catalog example](https://github.com/0xMudit/x1-chat/issues/465). Check the issue for recent activity and leave a short comment with your plan. The core tests run without a model or microphone.

[Find a first issue by topic](https://x1-chat-0x-mudit.vercel.app/contributors#start) · [Set up your fork](CONTRIBUTING.md) · [Ask for guidance](https://github.com/0xMudit/x1-chat/discussions/categories/q-a)

## Android Beta 2 · In-place updates

[Download Android 0.5.2](https://x1-chat-0x-mudit.vercel.app/download/android). Install it over public Beta 1 without uninstalling. Future updates can download on unmetered networks. Android may ask you to confirm installation. Open Settings to manage downloads, installation and optional usage statistics.

## Beta 37 · Refined

Choose a theme, organize chats by day, style categories and adjust reading width. Select text to ask a follow-up or open a reply beside chat to edit a draft, compare answers or preview static markup. Press **Ctrl+K** to pin commands. The model picker now filters by capability and availability.

Open **Tools → Studio** for documents, chart previews, research PDFs, local schedules and smart model routing. Press **Ctrl+Shift+J** over selected text for X1 Quick. Configure Yuri Live in Settings and review recoverable Napolean tasks before resuming.

[Beta 37 guide](docs/releases/2.0.2-beta.37.md) · [Encrypted file transfer for Android browsers](https://x1-chat-0x-mudit.vercel.app/sync)

## Beta 33 · Windows updates

Already on Beta 36? Open X1 online and restart after the update downloads. X1 verifies the signed manifest and reuses intact model files. Check the product version in **Properties → Details** on the app, launcher and Yuri helpers. [Release notes and installation checks](docs/releases/2.0.2-beta.33.md)

## Beta 32 · Ask /napolean

Type **/** to browse skills, plugins and commands at the start of a chat, choose **Napolean** and describe the task. Try **/napolean Find PDFs over 10 MB in Documents**. You can also ask for several apps at once. Plans generated from unfamiliar wording use the local model and require review. No plugin account is needed.

[Beta 32 examples and limits](docs/beta32.md)

## Beta 31 · Napolean for Windows

- Find large files, save a list to Downloads, launch apps or move text between named windows from chat or Yuri.
- Review which windows a task will use. Stop a running window task with Ctrl+Alt+Y. You complete payments and sign-ins.
- Switch between local and API models above the prompt without losing your draft.

[Beta 31 guide and examples](docs/beta31.md)

## Beta 30 · Project search and Windows dictation

- In **Code**, enable semantic search to find related files. The optional MiniLM encoder downloads once (24 MiB) and runs locally.
- Choose **Diagnose & retry** to check a JavaScript or JSON file. Add a JavaScript example to test behavior in an isolated worker. Review the proposed change before saving.
- In **Settings → Yuri**, test your microphone and enable system-wide dictation. Press **Ctrl+Alt+D** in a supported field to speak and again to insert. **Ctrl+Alt+Y** discards the preview.

[Beta 30 guide and limitations](docs/beta30.md)

## Beta 29 · Work across chats, files and browser tabs

- Open **Settings → Chat** to separate local memories by category or use related prompts. Archive or restore a chat from the sidebar.
- Choose **Add to side draft** beneath a reply. Edit and rearrange blocks beside the conversation, then save as Markdown, Word or PowerPoint.
- Open **Code** to check a folder and review edits across selected files. The optional [VS Code companion](extensions/vscode) helps prepare a local review.
- Ask Yuri to compare visible prices in task tabs or save a table as CSV. Review actions before they run.

[Beta 29 guide, examples and limitations](docs/beta29.md)

## Beta 28 · Recovery and release channels

- In **Settings → Updates**, choose Beta to keep previewing releases or Stable to wait for the next final build. This never downgrades the installed app.
- After an update from a compatible version, **Check for recovery** verifies a retained installer before offering to restart. Availability depends on the local cache. Back up first.
- Workspace backups preserve branches and bookmarks. Category instructions are optional and existing instructions win. Only import files you trust.
- X1 retries interrupted downloads and can restart the local worker without replaying a command. Press **Ctrl+Alt+Y** to stop Yuri during a session.

[Windows release checklist and recovery guide](docs/beta28.md)

## Beta 27 · Optional usage statistics

In **Settings → Privacy**, you can opt in to [usage statistics](docs/analytics.md). Sharing starts off. Reports exclude chats, files, recordings and API keys. Turn it off to stop reporting and remove the local installation ID.

Already on Beta 26? Keep X1 online, then quit normally once the update is ready. Your local model files are reused.

## Beta 26 · Start writing sooner

- Beta 28 now uses a display-only startup window. Start a draft when the workspace is ready.
- On repeat launches, read conversations while the local model starts. Scroll through earlier messages in smaller groups and jump back to the latest reply.
- Use an API model in another chat while a local reply is running. Each request keeps its own destination. Temporary chats stay local.
- PCs with up to 8 GiB of RAM default to automatic idle release unless you saved a preference. Typing a local prompt can wake the model early without forwarding your text.
- Yuri can prepare the next English voice turn during a live session. Preparation does not open the microphone.
- Beta 25 installations can receive a small patch when the installed files match. Quit normally after staging or choose Restart to update. The updater reuses both local model files.

[Beta 26 features and limits](docs/beta26.md)

## Beta 25 · Pick up where you left off

- Use Ctrl+Shift+Space on Windows for a temporary local question. Keep up to eight saved chat tabs and queue up to five local follow-ups per chat.
- Select Auto to choose among compatible installed models. Import a trusted single-file text GGUF or choose automatic idle unloading in Settings.
- Open Today for reminders and drafts. Press Ctrl+K for privacy controls, spreadsheet analysis, Google drafts or Canvas exports to DOCX and PPTX.
- Code can keep an encrypted project index on Windows. Reselect the folder to refresh it. PDF excerpts now cover up to 300 pages. Research includes available scholarly abstracts.
- Yuri supports read-only shared windows, Windows OCR on approved snapshots, continuing local voice follow-ups and reviewed recovery of eligible remaining steps. Scheduled requests open for review.
- Existing Beta 24 installs can use a smaller patch when the installed files match. Quit normally to apply a staged update. Both update paths reuse the local model.

[Beta 25 features and limits](docs/beta25.md)

## Beta 24 · Compare and organize

- Press Ctrl+K to compare two installed models or connected APIs on a fresh prompt. Check estimated API usage, set a monthly request limit or choose a spending threshold. Your provider may charge more than the estimate.
- Review new branches as a tree in Workspace. Compare excerpts from up to eight documents or choose Code to build a session-only index of an approved folder.
- Personalize next questions on device. Research briefs can add a local summary with source links. Verify claims against the excerpts.
- Schedule in-app reminders, export calendar events and save Canvas drafts as Word-compatible RTF files.
- Enable a local voice follow-up in Yuri settings. Save a completed command for review, check the outcome of clicks and resume eligible interrupted tasks within fifteen minutes. More Hindi and Hinglish commands are supported.
- Beta 23 users get a smaller patch when installed files match. The fallback update also excludes model files.

## What’s new in Beta 21

- Choose one of **100 skills** from the sparkle button, or save your own in Settings → Skills. Try `/flashcards Explain photosynthesis`. Use `/cmd open` to pick a folder for local file commands.
- Click **Talk to Yuri** to start listening. Say “stop Yuri” to finish. Manage voice, shortcuts and sharing in **Settings → Yuri**.
- Keep local Qwen or add an optional text API in **Settings → API models**. [Choose a provider or custom HTTPS endpoint](docs/personal-chat.md#api-models) and browse its models or enter a model ID. The selected provider receives your prompt, skill instructions and recent exchanges with that API. Keys are session-only unless you opt into encrypted storage. Provider charges may apply.
- Review or clear learned suggestions in Settings → Chat. Remember specific [plugin lookup approvals](docs/plugins.md) and read formatted results. When the next verified update is ready, choose **Update** or **Later**.

[Read the skills, API and local commands guide](docs/personal-chat.md)

## What’s new in Beta 20

- Search your saved chats with **Ctrl+F**, including titles, categories and messages. Enter opens the first result. Escape clears the search.
- Type two characters to see up to four local prompt suggestions. Use **Tab** or click to complete your draft. Temporary chats skip recent questions. Turn completions off in **Settings → Chat**.
- Review searches, file changes and Yuri requests in consistent dialogs. Sensitive desktop approvals open in a separate window.

## What’s new in Beta 19

Start a chat from the sunset workspace or choose an editable quick start. Memory is on by default in saved chats. Select **Memory** to review, correct, pause or clear entries. People sharing a desktop profile share this memory. Temporary chats skip it.

Use **Search** for linked Wikipedia extracts or Google News headlines. Ask “What’s the weather in Jabalpur today?” for a city forecast. Review the destination and query before sharing. Optional automatic weather is off by default.

[Memory and search guide](docs/personal-chat.md) · [Desktop feature stories](docs/desktop-feature-stories.md)

## What’s new in Beta 18

Windows shows a native sunrise loader while X1 checks local files and opens your workspace. Press Esc or click the close button to cancel startup. The chat window opens maximized when ready.

The server starts alongside model verification. CPU mode defers GPU discovery until needed, and a verified saved model can start directly when enough memory is available. The Beta 17 update reuses the existing model files. Text attachments now show their file size and support UTF-16 with a byte order mark.

Building the Windows runtime with `npm run prepare:engine` requires Rust and Cargo for Windows x64. Run `node scripts/build-loader.cjs` to rebuild only the native loader.

<details>
<summary>Earlier Windows releases · Betas 9–17</summary>

## What’s new in Beta 17

Windows updates reuse matching GPU, speech and browser files from Beta 16. The updater verifies every reused block and checks the complete installer against the signed release before installing. If a required file is missing or different, X1 downloads the app-only update and keeps the existing model.

## What’s new in Beta 16

- Open **Plugins**, enable a service and type `/` in chat. Try `/learn What is DNS?` or [set up another MCP server](docs/plugins.md).
- Drag a saved chat onto a category, onto Recent or onto the drop area above the sidebar. Use the category menu to give the local model instructions for its chats.
- Switch chats while a reply is running. Additional local replies wait their turn. Scroll up to keep reading, then use the down arrow to jump to the latest message.

## What’s new in Beta 15

- Open the model picker in the message box for hardware recommendations, optional downloads, storage controls and a speed test. X1 tries compatible Vulkan graphics and checks inference before using the GPU. CPU recovery is automatic.
- Group conversations into collapsible categories. Press Ctrl+Comma for full-page Settings.
- Review external requests from chat or Yuri. Configure Google Drive, Notion, Brave Search, Discord and compatible MCP tools under Connections. External services need internet and their own credentials.
- Pause Yuri between app steps and review recent tasks. Try experimental Hindi or Hinglish voice input with the 57 MiB speech pack.

[Beta 15 guide and limitations](docs/beta-15-plan.md) · [Release notes](https://github.com/0xMudit/x1-chat/releases/tag/v2.0.2-beta.15)

## What’s new in Beta 14

- Start in a centered message box beneath a small X1 sunset. Choose a quick start, attach a file or open **Talk to Yuri** without losing your draft.
- Read conversations in a narrower column with fewer controls competing for space. Open the menu at the top of a chat for exports and keyboard shortcuts.
- Use **…** beside **Settings** to switch between light and dark appearance, check for updates or read the changelog.

[Beta 14 release](https://github.com/0xMudit/x1-chat/releases/tag/v2.0.2-beta.14)

## What’s new in Beta 13

- Start a conversation from the sunset home screen. **Shuffle** switches between two sets of four editable prompts.
- Attach a document with **+**, choose a picture with the image button, or open **Talk to Yuri** without sending your draft.
- Find **Workspace**, **Code** and **Workflows** in the collapsible sidebar. Press **Ctrl+B** to toggle it or **Ctrl+Shift+F** to search the current conversation.
- Turn on **Temporary chat** to keep a conversation out of saved history. Leaving it clears the temporary messages. Files you export and actions taken outside X1 Chat still persist.

[Beta 13 release](https://github.com/0xMudit/x1-chat/releases/tag/v2.0.2-beta.13)

## What’s new in Beta 12

**Chat and Yuri can run multi-step tasks in Firefox, Brave and Chrome.** Start in **Workflows → Browser · Multi-step task** or type or say “Browser task in Brave, open x1-chat-0x-mudit.vercel.app/download then list links”. You can follow up with “Continue browser then summarize then save notes”.

- Check the plan and browser before opening a temporary profile. Approve site interactions and file saves. Stop with Ctrl+Alt+Y during a task.
- Use up to 12 steps per request. Continue in the same window within ten minutes. Close it with “Close task browser”.
- Use trusted public websites. Some pages, embedded controls and sign-in flows need manual handling. Do not enter passwords or payment details.

[Browser commands, privacy and examples](docs/browsers.md) · [Beta 12 release](https://github.com/0xMudit/x1-chat/releases/tag/v2.0.2-beta.12)

## What’s new in Beta 11

- **Firefox, Brave and Chrome** are the three supported browsers. Ask either Chat or Yuri to “Search Google for urbanization and download notes in Brave”. Choose a browser at confirmation or save it in a workflow. The launcher checks standard Windows installation folders.
- **Browser controls** let you scroll up or down, move back and forward, and switch to the next or previous tab. Approve the selected window each time. Protected pages, unavailable windows and focus changes can stop a request.
- **Smaller background updates** reuse matching Beta 10 voice and document files. Existing installations keep both Qwen files.

[How to use browser workflows](docs/browsers.md)

## What’s new in Beta 10

- **Yuri → Voice & microphone** gives you the film voice offline, Windows voice fallback, speed, a microphone test and hold-to-talk. Speech recognition still needs an installed English Windows recognizer.
- **Workflows** has editable starters. Try “Search Google for urbanization and download notes”. Approval opens the selected browser and sends the topic to Google and English Wikipedia. The built-in model uses Wikipedia introductions to draft a new text file with links in Downloads. Check the sources.
- **Code** lets you open a local folder. Select up to six UTF-8 files, ask a question or edit one small file at a time. Review the changed lines and approve the save. No commands run. X1 keeps unencrypted originals in the project-backups folder in its Windows profile. Exclude sensitive files.
- **Workspace** organizes projects, reusable context, bookmarks, branches and local backups. Attach a PDF with selectable text or a plain text file (UTF-8 or UTF-16 with a byte order mark). The attachment shows the original file size next to its name. Check excerpts before sending. Temporary chats are excluded from chat history and backups.

[Beta 10 walkthrough and limitations](docs/beta-10.md) · [Windows setup and contributor checks](docs/beta-10-checks.md)

## What’s new in Beta 9

- X1 Chat opens maximized on Windows. Launching in the tray keeps it hidden until you open it.
- Select **Check for updates** below the appearance button in the sidebar. Follow the download progress and choose **Restart to update** when ready.
- Attach WebP images to ask the local model about them. X1 Chat converts them on your PC.

Automatic checks still run at startup and every 30 minutes. A verified download installs on normal exit or when you choose to restart. Both model files stay on your PC.

</details>

## Yuri shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+Shift+Y | Open a Yuri prompt from another app |
| Ctrl+Alt+Space | Speak once |
| Ctrl+Alt+Y | Stop an active voice or window session |

Choose **Hey Yuri** to turn on wake listening. Say the phrase, wait for **Listening**, then ask a question. Tray and sign-in settings are under **Yuri → Windows & shortcuts**. The microphone stays off at sign-in.

Start with [the Windows guide](docs/yuri.md) for examples, permission boundaries and troubleshooting. Installers need Windows 10 or 11 x64 and 3 GB of free space during setup. Speech requires an installed English Windows recognizer. Screen control depends on each app’s accessible controls.

## Features

- Streaming text and image replies from the built-in model
- Reply cache for repeat prompts (streamed replay), model list cache, and long-lived static asset cache
- CPU inference with an 8,192-token context limit
- Chat history in local SQLite, with an optional Neon Postgres layer and localStorage fallback
- Signed background updates with model reuse on Windows
- Image attachments
- Markdown rendering with an HTML allowlist and LaTeX math (KaTeX)
- Context window trimming to fit `num_ctx`
- System prompt prefix cache (`lib/prompt-cache.ts`)
- Export chat as Markdown or JSON, import from JSON
- Keyboard shortcuts, dark and light themes, responsive sidebar
- shadcn/ui component library (`components/ui`) with Tailwind CSS
- Speed stats (tokens per second) while generating

## Yuri on Windows

Open Yuri with **Ctrl+Shift+Y**. Tap the microphone for one request or choose **Continuous voice**. Windows needs an English speech recognizer and microphone permission. Yuri waits for its reply to finish before listening again. It may ask you to correct uncertain speech. Pause voice to type or choose a window.

### Hands-free tasks across apps

Choose **Hands-free tasks across apps** and select up to six windows in speaking order. You can also authorize launching a new Notepad or Calculator. Only selected windows are available to the task. Yuri starts continuous English voice when you approve the session. Use **Pause voice** to type. **Run in background** minimizes X1 Chat and keeps a small panel with typed input, microphone controls and a stop button.

- “Copy Message from app one to Message in app two” transfers a single line between accessible fields without using the system clipboard.
- “Read Message in app two” reads back the result.
- “Summarize app one then paste into app two” uses the local model and asks for confirmation before entering the summary.
- “In Calculator click One then click Two” uses the shared calculator. Start a more flexible request with “Task”.

Yuri checks controls before each action and supports up to 16 steps in this mode. It can automatically write into empty plain-text fields, including fields that sync online. It asks before other button clicks outside the basic calculator keys and before running a model-generated plan. Avoid sharing account, payment or sensitive data. Some apps do not expose usable controls. A title change or missing control may stop the task. Check the result before retrying. Use Ctrl+Alt+Y to stop immediately. Closing the app ends all sessions.

### Review a single window

1. Select **Share window**, pick an open window, and confirm. Keep sensitive information out of view. The local model uses snapshots on request. Yuri does not add these snapshots to chat history.
2. Ask “Describe this window” or use a named control or its number. Try “Click Message then type hello then click Apply”. For a suggested plan try “Task, fill in Message with hello then click Apply”.
3. Check each step, target and text, then select **Review & run**. The Windows prompt asks for your approval. Clicks can submit changes. Keep the target in view and avoid touching the mouse or keyboard during execution.
4. Say “stop listening” during a listening turn or use the floating Stop button or **Ctrl+Alt+Y**. Closing the panel stops the session. Sharing and continuous voice time out after 30 minutes.

Single-window review handles up to eight actions on visible controls exposed by one Windows app. Some apps provide incomplete controls or blank images. Password detection is best effort. A changed window or missing control can stop a task after earlier steps have run. Check results before retrying. The local model can misunderstand screen contents or propose incorrect steps.

Developers can run `node scripts/prepare-yuri.mjs` and then `node scripts/test-yuri-window.cjs` on an unlocked Windows desktop to test a temporary form. The test moves the pointer, clicks, types sample text and checks the protected-field refusal.

## Screenshot

<p align="center">
  <img src="docs/screenshot.png" alt="X1 Chat desktop app" width="100%">
</p>

## Tech stack

- Next.js 14 (App Router), React 18, TypeScript (strict)
- Tailwind CSS and inline styles
- Zustand for client state
- Local SQLite (`better-sqlite3`), with an optional Neon serverless Postgres layer (`@neondatabase/serverless`)
- llama.cpp for offline CPU inference
- `marked` for Markdown and `katex` for math

## Quick start (desktop)

Download the [Windows x64 beta](https://x1-chat-0x-mudit.vercel.app/download). Compare the SHA-256 hash with the release checksum before running the installer. Beta 37 has no Windows publisher signature. It installs for your Windows account, starts X1 Chat and loads the model automatically. The app checks GitHub for updates, and needs internet for the initial starter download. After that, local chat works offline.

This beta uses Qwen3.5 0.8B Heretic Uncensored. It can generate incorrect or explicit replies. See [model and runtime notices](notices/THIRD-PARTY.txt).

### Build from source on Windows x64

Install Node.js 22.12+ with npm and the Windows x64 Rust toolchain with Cargo. First launch needs internet for about 615 MiB of model files. To prepare offline, put the two original starter files from the [model catalog](desktop/models.json) in the model folder. X1 checks their SHA-256 hashes before loading.

    npm ci
    npm run prepare:engine
    npm run desktop

The preparation script downloads checksum-pinned CPU, Vulkan and speech runtimes. Run npm run dist for the Windows installer. The model files are excluded from both Git and the Windows package. Electron starts the model process on a private loopback port and stops it on exit. For web-only development, provide a llama.cpp server with the starter model and alias Qwen3.5-0.8B.

### Windows beta updates

On Beta 3, run the model-free **Upgrade Beta 3** download once. New installations and installations missing a model file need the full setup instead. Back up important chats first.

Beta 4 and newer check published GitHub releases at startup and every 30 minutes while online. The app downloads a signed manifest and a compressed patch, then combines that patch with verified local runtime blocks. A changed runtime can require the larger Update executable. Neither path downloads the model. Select **Restart to update** or choose **Quit X1 Chat** in the tray to install. Allow setup to finish before reopening X1 Chat. Keep 3 GB free. Offline use continues if a release check fails.

### Publishing a new beta

Start from a commit containing the Windows beta workflow. Review your changes and bump the version in both package files. For example, after committing your features on the Beta 4 line, run

    npm version 2.0.2-beta.5 --no-git-tag-version
    git add package.json package-lock.json
    git commit -m "Release Windows beta 5"
    git tag v2.0.2-beta.5
    git push origin refs/tags/v2.0.2-beta.5

The tag must match the package version. The Windows beta workflow tests the source, builds both packages, installs setup on a Windows runner, exercises the starter download, verifies the patch and model preservation after upgrade, and publishes a prerelease after verifying both publisher signatures and the signed update manifest. Leave the tag free of existing releases and drafts for automatic publishing. Source pushes alone do not trigger publication. A manually published beta needs all five assets produced by the same process. The download site checks signed beta metadata with a five-minute cache.

The x1-windows-beta environment requires X1_BETA_SIGNING_KEY, an Ed25519 PKCS#8 PEM whose public key matches desktop/update-public.pem and the website. Keep the private key outside the repository. Only trusted maintainers should have beta tag creation rights. Changing the public key requires an upgrade signed by the old key first. The manifest authenticates the installer hashes. The exact Windows Beta 37 tag uses the signed manifest without Windows publisher signing. Subsequent beta tags require SignPath publisher signing and manual approval. [Prepare the release environment and run a rehearsal](docs/windows-signpath.md). Stable releases retain their separate certificate checks.

For local packaging after the production build, run scripts/prepare-server.mjs, scripts/windows-beta.mjs update, scripts/windows-beta.mjs setup, scripts/make-patch.mjs and scripts/sign-beta.mjs with Node in that order. Signed assets are under dist-electron/<version>/publish. Run node scripts/check-beta-updater.cjs with a previous installation folder to exercise the update logic. Add --exit to simulate normal exit or --live to verify the public GitHub feed. The harness records the installer command without executing it.

## Environment variables

X1 Chat runs locally without any paid or cloud API keys. All variables below are optional — copy [`.env.local.example`](.env.local.example) to `.env.local` for the app (or put the website variables in `website/.env.local`). Real `.env*` files are ignored by git.

### App

| Name | Required | Purpose |
| --- | --- | --- |
| `X1_ENGINE_URL` | No | llama.cpp server URL. Default: `http://127.0.0.1:8080` (see `lib/engine.ts`). |
| `X1_ENGINE_KEY` | No | API key for a standalone llama.cpp server. Desktop generates a fresh key per session (see `lib/engine.ts`). |
| `X1_ACTIVE_MODEL` | No | Path to a file containing the active model ID. Falls back to `Qwen3.5-0.8B` (see `lib/engine.ts`). |
| `X1_DB_PATH` | No | SQLite file path. Default: `data/x1chat.db` (see `lib/db.ts`). |
| `X1_RESPONSE_CACHE_TTL_MS` | No | Reply cache TTL in milliseconds. Default: `600000` (10 minutes). `0` disables the cache (see `lib/response-cache.ts`). |
| `X1_MAX_PERFORMANCE` | No | Enabled by default; set to `0` to disable max-performance CPU thread/batch defaults (see `lib/performance.ts`). |
| `DATABASE_URL` | No | Only for the optional cloud Neon Postgres layer (`lib/neon-db.ts`). Not used by default. |

### Shared / Website (`website/`)

| Name | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | No | Public site origin for metadata, blog links, and checkout redirects. Default: `https://x1-chat-0x-mudit.vercel.app` (see `app/layout.tsx`, `website/`). |
| `STRIPE_SECRET_KEY` | No | Stripe secret key for website checkout/pricing (`website/lib/stripe.ts`). Without it, `POST /api/checkout` returns `503`. |
| `STRIPE_PUBLISHABLE_KEY` | No | Stripe publishable key for the website (`website/lib/stripe.ts`). Default: empty string. |
| `STRIPE_WEBHOOK_SECRET` | No | Stripe webhook signing secret (`website/app/api/webhooks/stripe/route.ts`). Needed only when handling webhooks (returns `500` if unset). |

## Docker

Build the image:

```bash
docker build -t x1-chat .
```

Run it:

```bash
docker run -p 3000:3000 \
  -v x1data:/app/data \
  -e X1_ENGINE_URL="http://host.docker.internal:8080" \
  x1-chat
```

The `x1data` volume keeps the local SQLite database (`/app/data/x1chat.db`) between container runs.

Inside a container, `127.0.0.1` is the container, not your machine. On Docker Desktop (Windows and macOS), use `http://host.docker.internal:8080` to reach llama.cpp on the host. On Linux, use the host IP or add `--add-host=host.docker.internal:host-gateway`.

The image uses Next.js standalone output and runs as a non-root user on port 3000.

The beta image uses Node 22 and downloads the model files from the project's Google Drive folder into `/app/model` at build time (see the `model` stage in `Dockerfile`). The build fails if the download fails or the files do not match their SHA-256 checksums. Model files are not stored in git.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run desktop` | Build if needed, start production, and launch the Electron window |
| `npm test` | Run unit tests (Vitest) |
| `npm run typecheck` | Type check with TypeScript (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`next lint`) |

## Project structure

```
app/
  api/                 API routes (chat, models, chats, messages, stop, preload,
                       modelinfo, health, preferences, workspace)
  layout.tsx           Root layout and metadata
  page.tsx             Main chat screen
  globals.css          Theme variables and styles
components/            UI components (Sidebar, Header, MessageList, Composer,
                       Dialogs, Categories, Projects, ProjectEditor, Workflows,
                       WebProgress, VoiceTools, TemporaryChat, HomeWorkspace,
                       SettingsPage, Yuri, UpdateBanner)
  ui/                  shadcn/ui primitives (button, dialog, select, dropdown-menu, ...)
hooks/
  useGenerate.ts       Sending, streaming, stop and regenerate logic
lib/
  context.ts           Context window trimming and reply reserve
  prompt-cache.ts      Server-side system prompt cache
  db.ts                Local SQLite storage (default data layer)
  response-cache.ts    LRU/TTL cache for completed chat replies
  models-cache.ts      30-second cache for the llama.cpp model list
  engine.ts            Local model endpoint, health check and image formatting
  neon-db.ts           Optional Neon Postgres layer (not used by default)
  documents.ts         Local document attachment parsing
  validate.ts          API input validation helpers
  web-task.ts          Background web task orchestration
  voice.ts             Speech/voice helper utilities
  workspace.ts         Workspace, category, and project persistence helpers
  markdown.ts          Markdown renderer with HTML allowlist
  utils.ts             Small helpers
store/
  index.ts             Zustand store (chats, settings, theme)
types/
  index.ts             Shared TypeScript types
desktop/
  main.cjs             Electron main process (window + local server)
  engine.cjs           Starts the bundled text and vision model
  updater.cjs          Auto-update check, download progress, and installer launch
  updater-core.cjs     Version comparison and release/asset parsing helpers
  preload.cjs          Safe IPC bridge exposing the updater to the UI
  *.test.ts            Desktop, updater, and Yuri unit tests
website/               Marketing and download site (Next.js app + tests/)
scripts/               Build, packaging, and Yuri verification scripts
docs/                  Guides, screenshots, compatibility checklist, and stories/
public/                Icons and web manifest
```

Unit tests (`*.test.ts`) live alongside the code in `app/api/`, `components/`, `lib/`, and `desktop/`. See the [testing guide](docs/testing.md) for examples and separate website checks.

## API routes

| Route | Purpose |
| --- | --- |
| `POST /api/chat` | Stream a reply from llama.cpp |
| `GET /api/models` | List llama.cpp models |
| `POST /api/stop` | Acknowledge a stop request. The client cancels the active stream. |
| `POST /api/preload` | Load a model into RAM/VRAM at startup and keep it loaded |
| `GET /api/modelinfo` | Model details |
| `GET /api/health` | Health check (app and llama.cpp) |
| `GET, POST /api/chats` | List and create chats |
| `GET, PUT, DELETE /api/chats/[id]` | Read, update and delete a chat |
| `GET, POST, PUT /api/chats/[id]/messages` | List, add and update messages |
| `PUT /api/chats/[id]/messages/[messageId]` | Update a single message by ID |
| `GET, PUT /api/preferences` | Read and save user preferences |
| `GET, PUT /api/workspace` | Read and save local workspace state |
| `POST /api/workspace` | Restore validated chats from a backup |

## Roadmap

Follow [the public roadmap](https://x1-chat-0x-mudit.vercel.app/roadmap) for Windows performance, Yuri permissions, document previews and Android setup. macOS, Linux and iOS are in planning. [Suggest an idea](https://github.com/0xMudit/x1-chat/discussions/categories/ideas) or try the [Windows compatibility checklist](docs/windows-compatibility.md).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before you open a pull request.

Thanks to the people who build X1 Chat.

<p>
<a href="https://github.com/Mudityadev"><img src="https://avatars.githubusercontent.com/u/147902558?s=88" width="44" height="44" alt="@Mudityadev"></a>
<a href="https://github.com/aaqilmohamedkt"><img src="https://avatars.githubusercontent.com/u/301678182?s=88" width="44" height="44" alt="@aaqilmohamedkt"></a>
<a href="https://github.com/0xMudit"><img src="https://avatars.githubusercontent.com/u/290255401?s=88" width="44" height="44" alt="@0xMudit"></a>
<a href="https://github.com/shi1720"><img src="https://avatars.githubusercontent.com/u/162955781?s=88" width="44" height="44" alt="@shi1720"></a>
<a href="https://github.com/MikeiasYuri"><img src="https://avatars.githubusercontent.com/u/89169609?s=88" width="44" height="44" alt="@MikeiasYuri"></a>
<a href="https://github.com/hdphuc201"><img src="https://avatars.githubusercontent.com/u/83865270?s=88" width="44" height="44" alt="@hdphuc201"></a>
<a href="https://github.com/raghav8218"><img src="https://avatars.githubusercontent.com/u/173666295?s=88" width="44" height="44" alt="@raghav8218"></a>
<a href="https://github.com/F-MED"><img src="https://avatars.githubusercontent.com/u/128859134?s=88" width="44" height="44" alt="@F-MED"></a>
<a href="https://github.com/piyushkumarr16"><img src="https://avatars.githubusercontent.com/u/96583126?s=88" width="44" height="44" alt="@piyushkumarr16"></a>
<a href="https://github.com/Vuap12"><img src="https://avatars.githubusercontent.com/u/180910092?s=88" width="44" height="44" alt="@Vuap12"></a>
</p>

[Meet the contributors and print a certificate](https://x1-chat-0x-mudit.vercel.app/contributors#people) · [See this week’s merges](https://x1-chat-0x-mudit.vercel.app/contributors#week) · [Full contributor history](https://github.com/0xMudit/x1-chat/graphs/contributors)

## License

The app uses the [MIT license](LICENSE). Model weights and third-party components have [separate licenses](notices/THIRD-PARTY.txt).
