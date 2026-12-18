# Contributing to X1 Chat

Thanks for your interest in X1 Chat. This guide tells you how to set up the project, pick work, and send a pull request.

By taking part, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## 1. Set up the project

1. Fork the repo and clone your fork:

   ```bash
   git clone https://github.com/<your-username>/x1-chat.git
   cd x1-chat
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Install Ollama, start it, and pull a model:

   ```bash
   ollama pull llama3.2
   ```

4. Create `.env.local` in the project root and add your Neon connection string:

   ```env
   DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
   ```

5. Start the dev server:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000 and check that the header shows "Connected".

Never commit `.env.local`. It is ignored by `.gitignore`.

## 2. Pick a story

Open feature stories are in [`docs/stories/`](docs/stories/). Each story has:

- A user story ("As a ..., I want ..., so that ...")
- Why it matters and the current state in the code
- Acceptance criteria as checkboxes
- Implementation notes and files to touch
- Out of scope items

To claim a story:

1. Open a GitHub issue with the story title, or comment on the existing issue.
2. Wait for a maintainer to say it is yours (or just open a draft PR for small stories).
3. Work on one story per pull request when possible.

If you find a bug that is not in the stories, open an issue with steps to reproduce, what you expected, and what happened.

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
- Update the story file: mark finished checkboxes and add a short note if a decision changed.

## 4. Check your work

Run these before you open a pull request:

```bash
npm run typecheck
npm test
npm run build
```

GitHub Actions runs the same checks on every push and pull request (`.github/workflows/ci.yml`).

For UI changes, write in the pull request what you clicked and what you saw. Screenshots help.

## 5. Open a pull request

Your pull request should include:

- What changed and why
- The story file it closes (for example "Closes story 01: User accounts")
- How you tested it
- Screenshots or a short recording for UI changes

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

Open a GitHub discussion or issue. We are happy to help new contributors.
