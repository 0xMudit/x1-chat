# Story 06: Safe tool use

**Size:** Large
**Depends on:** 01 (user accounts, for audit and permissions)
**Status:** Open

## User story

As a user, I want the model to use tools such as web search, code execution, or file reading, with my permission, so that it can do real tasks and not just talk.

## Why this matters

Chat answers are limited to what the model already knows. Tool use lets the model ask for an action, get a result, and continue. The hard part is safety: a tool can leak data, run harmful code, or loop forever. Tools must be opt-in, limited, and visible.

## Current state

- `app/api/chat/route.ts` sends plain messages to Ollama with `stream: true` and `think: false`.
- There is no tool registry, no tool loop, and no permission UI.
- The app runs on the server with access to `DATABASE_URL` and the local machine. This makes tool safety important.

## Acceptance criteria

- [ ] A tool registry in `lib/tools/` describes each tool: name, description, JSON schema for arguments, handler, and timeout.
- [ ] Tools are disabled by default. The user turns each one on in settings or per chat.
- [ ] Before the model runs a tool, the UI asks the user to allow or deny the call, showing the arguments.
- [ ] The chat route runs a tool loop: model asks for a tool, server runs it, result goes back to the model, repeat. Maximum steps (for example 5) and a total time limit are enforced.
- [ ] Every tool call and result is saved and shown in the chat as a collapsible block.
- [ ] Tool failures and timeouts return a structured error to the model; they do not crash the stream.
- [ ] Code execution runs in a sandbox with no network and no filesystem access to the project or `.env.local`, with memory and CPU limits. If a sandbox is not available, ship without the code tool.
- [ ] File reading is limited to an allowlisted directory that the user chooses.
- [ ] Web search results are cited with links.
- [ ] Tests cover the loop limits (max steps, timeout) and argument validation.

## Implementation notes

1. Start with one safe tool to prove the loop, for example a calculator or web search through a search API. Add tools one by one.
2. Use Ollama's tool calling format if the selected model supports it. If it does not, skip tools for that model and say so.
3. Inject the tool list into the chat request. Extend `hooks/useGenerate.ts` and `app/api/chat/route.ts` to handle tool calls. Note that tool loops do not fit a single streamed reply; consider a server-side orchestrator or a separate loop route.
4. Validate every tool argument against the JSON schema before running the handler.
5. Store the tool calls and results as part of the message (for example a `tool_calls` JSONB column) so they appear after reload.
6. Never let a tool handler read `process.env` or build shell commands from model text.

## Files likely touched

- New `lib/tools/` (registry, handlers, validation)
- `app/api/chat/route.ts`, new tool route if needed
- `hooks/useGenerate.ts`, `store/index.ts`, `types/index.ts`
- `components/MessageList.tsx`, `components/Dialogs.tsx`
- `lib/neon-db.ts`

## Out of scope

- Autonomous background agents that run without the user present
- Tool marketplaces or user-written plugins

## Testing

- A model that calls the same tool forever must stop at the step limit.
- Deny a tool call and confirm the model gets "denied" and continues.
- Try to run code that reads `.env.local` or opens a network connection. It must fail.
- Add tests for the loop and schema validation.

## Definition of done

Acceptance criteria are checked, tests pass, and a security review of the tool handlers is written in the pull request.
