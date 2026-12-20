# X1 Chat and Yuri · Beta 15 guide

Windows x64 · Upgrade through the in-app updater to keep both starter files.

## Organize the workspace

Open **Settings** from the sidebar or press Ctrl+Comma. Appearance, Chat, Local model, Yuri, Connections and Updates have separate sections. Chat changes save as you leave a field. Engine settings require Apply changes and a restart. Use **Back to chat** or Escape to return to your draft.

Collapse **Tools** to make room for conversations. Create a category in the sidebar, use its plus button for a new chat or move an existing chat from its options menu. You can rename categories and collapse them separately. Removing a category keeps its conversations in Pinned or Recent. Save any category notes and unfinished draft first.

## Pick a local model

The Windows installer includes the CPU runtime. On first launch, X1 downloads the 0.8B model and its vision file from Hugging Face if needed, about 615 MiB in total. Existing Beta 14 installations can reuse both files through the built-in updater. The first download needs internet. If it stops, reopen X1 to resume. You can chat offline once the files are verified.

Open the model picker in the message box. Review available memory, free disk space, CPU threads and the graphics adapter. Automatic mode tries Vulkan when the graphics driver reports enough free memory. An inference test must pass. Failure switches to CPU and saves that preference. After updating the driver, select Automatic again and restart. The speed test uses a short fixed prompt and never sends your chat. Shared graphics memory does not increase the memory budget. Only 0.8B accepts images. Selecting another model changes both chat and Yuri.

| Example usable RAM | CPU threads | Suggested model with enough free memory | Download |
| --- | --- | --- | --- |
| 4 GB | 2 | Qwen3.5 0.8B | 615 MiB with vision |
| 8 GB | 4 | Qwen3.5 2B | 1.2 GiB |
| 16 GB | 8 | Qwen3.5 4B | 2.6 GiB |
| 32 GB | 16 | Qwen3.5 9B | 6.4 GiB |

These are example estimates. A busy PC may get a smaller recommendation. The 21B, 27B and 40B variants require at least 24, 32 and 48 GB respectively and may be slow on CPU. These are manual choices. See the [catalog](../desktop/models.json) for exact Hugging Face sources, revisions, file sizes and SHA-256 hashes. Some variants are uncensored and may produce explicit or inaccurate answers. Review the individual model cards and terms before use.

Select **Download** to start a transfer. **Pause** keeps the partial file. Select the same model to resume. X1 checks the file against its expected hash before loading. Optional models stay in the Windows user profile. Select **Use model** to switch back to a cached model. Switch away before removing an optional download. The starter files stay available for recovery.

## Voice and tasks

In Settings → Yuri choose English, Hindi or Hinglish. The last two options use a shared 57 MiB multilingual Whisper pack downloaded on demand. The microphone stays local. Hindi and Hinglish input is experimental. In testing, the small speech model misheard short synthesized commands in both modes. Keep English selected for more predictable voice control. Review the proposed request and press Enter. Try “कैलकुलेटर खोलो” or “Chrome kholo”. Wake and emergency voice commands use Windows English recognition. Reply voices depend on installed support.

During a multi-app task, pause after the current step. Resume continues with fresh control checks and the existing timeout. Ctrl+Alt+Y cancels. The session history shows up to 20 redacted task summaries. It clears when the session UI is unloaded.

## Connect a tool

Open **Settings → Connections**. Choose a provider, configure its credentials or a compatible MCP endpoint and review the destination before approving any request. X1 protects saved credentials with Windows encryption. The selected provider receives the approved input. Never paste a credential into a chat.

| Connection | What to configure | Example |
| --- | --- | --- |
| Google Drive | Sign in using your own Google desktop OAuth client or provide a Drive metadata token. | Search Google Drive for budget |
| Brave Search | Brave Search API key | Search Brave Search for urbanization |
| Notion | Sign in to the hosted Notion MCP service or provide an integration token | Search Notion for weekly notes |
| Discord | Webhook URL for the intended channel | Send to Discord: The draft is ready |
| Chrome | A compatible MCP server for a tool, or use the built-in browser workflow | Use Chrome MCP to https://example.org |

An [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports) connection uses HTTPS or local HTTP and an optional bearer token. Choose one tool with a single text input per provider. Servers that only offer standard input/output or interactive OAuth require a compatible bridge. Browser workflows still support Chrome, Brave and Firefox. Shopping requests can open product searches. Choose items and complete checkout yourself.

## Verification and remaining coverage

| Area | What would count as done |
| --- | --- |
| Windows trust | Configure an Authenticode certificate for the installer, updater and app. Verify publisher and timestamp on a clean Windows account. Keep the existing signed update manifest. |
| [Clean Windows test](https://github.com/0xMudit/x1-chat/issues/63) | Install without developer tools, interrupt and resume the first download, chat offline, upgrade Beta 14 using the small patch, compare both model hashes and confirm what uninstall retains. |
| Model compatibility | Load each optional model on suitable hardware, time the first reply, measure peak memory and test recovery after a failed switch. Repeat across compatible and older GPU drivers. |
| Live connections | Use dedicated test accounts to verify provider permissions, expired tokens and cancellation. Check the destination and receipt in a private test channel before claiming live Discord delivery. |
| [Window focus](https://github.com/0xMudit/x1-chat/issues/1) | Cover a shared test window or switch apps mid-task. Verify Yuri pauses before typing, identifies the intended window and offers a safe way to resume. |
| [Multiple displays](https://github.com/0xMudit/x1-chat/issues/26) | Check 100% and 150% scaling, a second monitor to the left, moving a target mid-task and disconnecting the monitor. |
| [Issue tracker](https://github.com/0xMudit/x1-chat/issues) | Compare open stories with shipped behavior and acceptance tests. Start with #13, #15, #22, #45, #50 and #53. Close only after validation. |

## Recommended features

| Priority | X1 Chat | Yuri |
| --- | --- | --- |
| First | [Redact screenshots](https://github.com/0xMudit/x1-chat/issues/47) before attaching. Confirm hidden pixels cannot be recovered from exported files. | Show each step, its target and the outcome. Pause when the target changes. Resume from the last confirmed step without repeating a submission. |
| Next | Search across selected project files, preview a multi-file change, approve individual files and undo only if the files still match. | Offer a dry run of a saved workflow with example values, destination apps, permissions and expected outputs. |
| Next | Turn PDF page references into clickable links. Show where extraction stopped and identify scans that need OCR. | Let users hand off a sign-in or an unsupported page, then re-check the selected tab before continuing. |
| Later | Add [local storage usage](https://github.com/0xMudit/x1-chat/issues/46) with a per-chat breakdown and a review step before removal. | [Expand offline Hindi](https://github.com/0xMudit/x1-chat/issues/28) and mixed Hindi–English commands. Measure accuracy, memory, latency and model licensing before promising support. |

Keep the browser scope to Chrome, Brave and Firefox. Continue asking before consequential actions. Stop must remain available throughout a task.
