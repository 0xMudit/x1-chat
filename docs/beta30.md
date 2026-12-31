# X1 Chat for Windows · Beta 30

Beta 29 checks GitHub on the Beta channel after launch and every 30 minutes. Once an update is ready, quit normally or choose Restart to update. Both the patch and the app-only fallback reuse your intact chat model and vision file. A missing or damaged file can require a repair. The Windows beta has signed update metadata and may show an unknown publisher warning.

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

## Troubleshooting

In **Settings → Yuri**, choose the input and select **Test mic**. Wait for the listening message before speaking. The level check does not save or transcribe audio. If the level stays near zero, check mute, microphone privacy permissions and the input volume under Windows Settings → System → Sound.

A graphics device can be detected but still fail during inference. X1 returns to CPU and saves that choice. After updating your driver, open the model picker and choose Automatic or a specific Vulkan device for the next launch. The preview and installed app use separate profiles. Chat model weights are unchanged. Enabling search for the first time in the public app may require downloading the optional encoder even if you used the preview.
