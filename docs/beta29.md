# Windows Beta 29

## Personalization

In Settings → Chat, **Separate project memories** limits local memory and learned suggestions to the current category. Uncategorized chats share one scope. Moving a conversation moves its saved memories. This is an organizational filter within one local account. It provides no access control between different people using the same PC.

**Related prompts** starts off. Enable local memory, suggestions and prompt learning to reuse short, relevant earlier questions. A long local thread can keep brief excerpts of older user turns when space permits. Temporary chats skip these features. Review learned items in Settings → Chat.

## Chats and documents

- Move a conversation to Archive or Trash from its sidebar menu. Expand the group to restore it. Trash persists until explicitly deleted. Workspace backups skip Trash. Older backups may still include removed messages.
- Select **Add to side draft** below a reply to place an editable copy next to the chat. Reorder copies using the grip or arrows. Export important drafts separately. Side drafts in saved chats are local, limited to 20 blocks per chat and excluded from backups. Temporary drafts disappear when you leave that chat.
- Use Win+Shift+S to select a Windows screenshot and Ctrl+V in the composer. Check the image before sending to a local vision model. PDF review shows extracted text by page and excludes layout and scanned pages. JSONL and NDJSON accept 10,000 nonblank records and cite physical lines.
- Open Spreadsheet with Ctrl+K. Select a numbered worksheet. Analysis skips formulas and uses raw cell values. A simple Markdown table in a reply has a **Chart & Excel** option. Export includes the first table only, within the first 2,000 lines and 100 columns. Check cells before using exported data.

## Code

Open a trusted folder, build the local index, and ask a question. The index refreshes before each folder question. Results use lexical matches in up to 600 supported text files, with excerpts and line references. Staged Git changes show names and statuses only and require Git in the standard location. JavaScript syntax checks use script syntax. Module imports, JSX and TypeScript require your normal project tools.

Select up to six small files. A batch request prepares proposals using the selected files. The model can omit code. Review each file and its diff independently. Each accepted save keeps a private backup and offers a preview of the previous revision during the session. A rejected or interrupted operation does not undo earlier accepted saves.

The optional VS Code companion copies selected code and matching diagnostics to the system clipboard after confirmation and opens X1 Quick. Paste and review before sending. Clipboard sync may be enabled in Windows.

## Yuri

- Try “Dictate meeting moved to three” and review the text before copying it. “No, I meant tomorrow” can revise an unambiguous day in the last request. A correction opens for review and cannot reverse actions already taken.
- Add up to six typed prompts to the session queue. **Answer all locally** processes questions sequentially without tools. Review action requests individually. Stop cancels unfinished work and clears the queue.
- Try “Browser task: open example.org then open in new tab example.com then compare tabs”. Only the first six tabs in the separate task browser are compared. “Compare prices” looks for visible currency lines. Verify amounts, availability and sources independently.
- “Continue browser: extract table” reads the first visible, read-only HTML table. “Continue browser: save table as CSV” asks before creating a new file. Tables must fit within 500 rows, 50 columns and 100,000 characters. Protected pages stop the task. This does not access personal browser profiles.
- Ctrl+Alt+Y stops a session. If another app takes focus, check what already happened before retrying any step.

## Upgrade and recovery

Stay on the Beta channel. Beta 28 checks GitHub in the background and applies the verified update on normal exit or when you select Restart to update. Both the patch and full application update exclude the model. A missing or corrupted model may require repair. For older versions and cache-dependent recovery, see the [Windows recovery guide](beta28.md). Windows may show an unknown publisher warning during the beta.
