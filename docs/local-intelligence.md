# Windows preview guide

This is an unpacked developer preview. Start **X1 Chat Preview.exe** from its own folder. Keep the other files beside it. The preview has separate settings and chats, starts on CPU and does not participate in automatic beta updates. Close the regular app first if shortcuts conflict. Windows may show an unknown publisher warning.

## Search a project by meaning

1. In **Code**, open a trusted folder and select **Enable semantic search**.
2. On the first run X1 downloads a verified 24 MiB MiniLM encoder from Hugging Face. It runs locally. The model is separate from your chat model.
3. Ask a question such as “Where are customer payments collected?” Check the cited files and lines.

The local keyword index can persist with Windows encryption. The optional vectors stay in memory and are refreshed for changed files before a question. Forgetting the folder drops both indexes. The encoder remains installed. The search covers up to 600 supported files or about 12 MB. Each file must be UTF-8 and at most 256 KiB. Up to six short passages are sampled per file. Long files can have gaps. English queries usually work best. Use keyword search if you need a particular identifier.

## Diagnose and retry

Select a short standalone JavaScript or JSON file in **Code**. Choose **Diagnose & retry**. JSON supports syntax checks. For a behavior check on JavaScript, enter an expression such as `add(2, 3) === 5` that should evaluate to true. Without an expression X1 checks syntax only.

X1 checks the original and asks local chat to repair failures up to three times. Each JavaScript behavior check runs separately in QuickJS inside a disposable worker with memory and time limits. No project scripts, Node APIs or imports are made available. The expression must be synchronous. A passing example does not guarantee correctness. Review the entire diff and use **Review & save** to apply it. Stop cancels the job. Failed candidates cannot replace the file.

## Dictate into a Windows field

1. In **Settings → Yuri**, enable **System-wide dictation**. Stop any other active Yuri session.
2. Place the cursor in an editable field with no text selected. Press **Ctrl+Alt+D** and speak after the listening indicator appears.
3. Review the preview. Press **Ctrl+Alt+D** again to insert in the original field. **Ctrl+Alt+Y** cancels. The preview expires after 15 seconds.

A phrase must fit on one line and contain at most 240 characters. Dictation does not send Enter, use the clipboard or interpret a phrase as an action. Focus changes, detected password fields, terminal windows, unsupported controls and some applications block insertion. The preview appears on screen. Avoid dictating secrets.

## Developer checks

- Run `npm run typecheck`, `npm run lint` and `npm test`. Set `X1_TEST_SPEECH=1` on Windows for generated speech tests.
- Run `node scripts/check-hardware.cjs` on Windows with the public app installed. It checks simulated RAM tiers separately from CPU and Vulkan inference. A device that falls back to CPU is reported separately.
- Run `node scripts/prepare-yuri.mjs`, then `node scripts/test-dictation.cjs` on an interactive Windows desktop. Leave the disposable form focused. This test uses generated speech.
- After a production build and `node scripts/prepare-server.mjs`, run `node scripts/local-preview.cjs` to build a separate local copy using the installed Windows runtime and verified starter weights. Do not distribute this local directory as a public installer.
