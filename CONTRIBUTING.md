# Contributing to X1 Chat

Thanks for your interest in X1 Chat. This guide tells you how to set up the project, pick work, and send a pull request.

By taking part, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## 1. Set up the project

1. Fork the repo and clone your fork:

   ```bash
   git clone https://github.com/<your-username>/x1-chat.git
   cd x1-chat
   ```

2. Use Node.js 22.12 or newer and run `npm ci`.
3. Run `npm run typecheck`, `npm run lint` and `npm test`. Unit tests work without a model or microphone. See the [testing guide](docs/testing.md) for where tests live and how to run each suite (including `website/tests/`).
4. For local Windows inference, follow the [desktop build instructions](README.md#build-from-source-on-windows-x64). The app uses its bundled llama.cpp engine and two GGUF files. Local chat uses SQLite. You can leave Neon unconfigured.
5. Run `npm run build` and `npm run desktop` to try the app.

## 2. Pick an issue

Start with the [first issue board](https://x1-chat-0x-mudit.vercel.app/contributors#start). Filter by Chat, Yuri, Docs, Tooling or Website. For help getting started, post the issue link, what you tried and one specific question in [Q&A](https://github.com/0xMudit/x1-chat/discussions/categories/q-a). Experienced contributors can help by pointing to the relevant file or suggesting a test.

Browse [open contributor issues](https://github.com/0xMudit/x1-chat/issues). Comment on an issue with your approach or open a draft pull request. Include steps to reproduce bugs using synthetic data.

For Yuri work, run `node scripts/prepare-yuri.mjs` on Windows x64 and test on an unlocked desktop with `node scripts/test-yuri-window.cjs` and `node scripts/test-yuri-tasks.cjs`. These open temporary forms, move the pointer and interact with test controls. Keep private information out of screenshots and logs. Preserve the stop shortcut, window permissions, and confirmation checks.

### Voice regression checks

On Windows, set `X1_TEST_SPEECH=1` for the test process and run `npm test -- --maxWorkers=2` with an installed English speech recognizer and voice. These optional tests generate local WAV files and remove them afterwards. They do not record the microphone.

Run `node scripts/test-yuri-voice.cjs` to exercise app numbers, a simulated field transfer, silence, low-level noise, uncertain recognition and a spoken stop during a pending task. This test uses synthetic audio and in-memory controls. For the separate native tests, follow the [Windows compatibility checklist](docs/windows-compatibility.md).

Exercise [the user guide](docs/yuri.md) in a disposable profile before changing tray behavior, speech or sharing. Check that a lock, stop or quit releases the microphone, that the status indicator follows wake mode and that the tray remains reachable after a shortcut collision.

## 3. Make your change

- Create a branch from `main`:

  ```bash
  git checkout -b feat/story-01-user-accounts
  ```

- Use clear branch names: `feat/...` for features, `fix/...` for bugs, `docs/...` for docs.

- Keep the style of the code around you:
  - TypeScript strict mode is on. Avoid `any` when you can.
  - Shared logic goes in `lib/`, React components in `components/`, server routes in `app/api/`, and shared types in `types/`.
  - Validate all input to API routes (type, length, allowed values).
  - Use parameterized queries in `lib/neon-db.ts`. Never build SQL with string concatenation.
  - Use the design tokens in `app/globals.css` (CSS variables such as `--accent` and `--line`) and inline styles like the other components.
- Do not add a new library unless the project needs it. Explain why in the pull request.
- Update relevant documentation and tests when behavior changes.

## 4. Check your work

Run these before you open a pull request:

```bash
npm run typecheck
npm test
npm run build
```

GitHub Actions runs the same checks on every push and pull request in the `check` job (`.github/workflows/ci.yml`). See [Required CI check name](docs/testing.md#required-ci-check-name) before renaming that job identifier, because branch protection rules match the reported check name.

### Showing an issue or fix

When reporting an issue or submitting a fix, **please attach a screenshot or short video if possible**. Show the steps that trigger the issue and the expected result. For a fix, a before-and-after comparison helps reviewers. If you cannot share a recording, written steps and test results are welcome.

Use a disposable profile with sample data. Hide private chats, tokens, personal details and notifications. Describe the relevant visual change in text so everyone can follow it. Report security concerns privately as described below.

## 5. Open a pull request

Your pull request should include:

- What changed and why
- The issue number it addresses
- How you tested it
- A screenshot or short video of the fix, if possible

Keep pull requests small and focused. A reviewer should be able to read the whole diff in one sitting.

A maintainer reviews the pull request. They may ask for changes. Push new commits to the same branch and the pull request updates.

## 6. Report a security problem

Do not open a public issue for security problems. Use the "Report a vulnerability" button on the repository Security tab (GitHub private advisories).

## Commit messages

Write short, active sentences that say what changed and why. Example:

```
Add batched message saves during streaming

Save the assistant reply every 500 ms and on stop, instead of on every token.
```

## Questions

Use [Discussions](https://github.com/0xMudit/x1-chat/discussions) for questions and proposals. For a reproducible bug, [open an issue](https://github.com/0xMudit/x1-chat/issues/new/choose). Please attach a screenshot or short video of the issue or fix when possible, with private information removed.
