# Beta 10 · Work on this PC

For the newer browser picker and navigation controls, see [Beta 11 browser workflows](browsers.md).

## Ask X1 or Yuri to research a topic

Open **Workflows** in chat or in Yuri. Pick **Research · Save notes**, fill in “urbanization”, check the preview, then use it in chat and press Send. You can also say “Search Google for urbanization and download notes”. Confirm the Windows prompt to go online.

The request opens Google in your default browser. Independently, X1 sends the same topic to English Wikipedia, takes up to three introductions and drafts a plain-text study file in Downloads. Links in that file point to Wikipedia. Check citations and facts. No Google results, browser credentials or history are scraped. If the source is unavailable, the search can still open without creating a file.

- Edit a pattern and give it a name to save a personal version. Braces such as {topic} mark inputs. Do not put private values directly in saved patterns.
- Regular chat, local speech and document extraction work offline. Browser searches and updates require a connection.
- For a shared browser, try “scroll down”, “scroll up”, “go back”, “go forward”, “next tab” or “previous tab”. Each requires review and a matching foreground window. Navigation ends sharing. Support depends on the browser, Windows accessibility, and the page. Private windows and protected controls are excluded. Browser requests are limited to supported commands.

## Make a workflow your own

1. Choose **Workflows → Study · Quiz**. Replace the pattern with “Give three questions on {topic} for {audience}.”
2. Enter a name like “My quiz” and select **Save pattern**. The original starter stays available. The copy appears under **My · My quiz** in both Chat and Yuri.
3. Enter “urbanization” and “grade 6”. Check the preview, then select **Use in chat** or **Use in Yuri**. Review the draft before sending. Next time, change the topic or audience.
4. To edit your copy, save it under the same name and confirm. To keep both versions, change the name. **Delete** removes a saved copy after confirmation.

Chat has eight starters for research, search, study, writing, code review and planning. Yuri adds six for navigation, transferring a field, summarizing across windows, switching focus, making a note and opening an app. A workflow fills in a request. It cannot add an unsupported browser action or grant access to a window.

## Work on a project

1. Choose **Code → Open folder**. Choose only a trusted project. Avoid credentials, private keys and unrelated personal data. Filters help but cannot identify every secret.
2. Select files by name. The last selected file is the target. Up to six files are read locally. The scanner skips links, common build folders and selected sensitive names. It limits depth to 10, entries to 10,000, and listed files to 3,000.
3. Ask about the selected files or choose **Suggest edit**. Files must be UTF-8, at most 256 KiB each. The model receives at most 14,000 characters of file context. AI replacements are limited to targets up to 5,000 characters. Edit larger files manually or narrow the scope.
4. Review removed and added lines. Reject incomplete output or change it in the editor. Saving requires Windows confirmation. If the original changed on disk, reopen the folder. Backups are unencrypted files under the X1 profile’s project-backups folder. The save result shows the exact path. Copy the original back to undo.
5. Choose **Forget folder** to clear the selection. X1 does not run shell commands, install dependencies, commit changes or run tests on your project.

## Voice and computer control

Yuri’s Film preset uses local Kokoro with 77% Heart and 23% Bella. The film has hand-timed narration, pronunciation and mixing. Live synthesis varies by sentence and CPU. The first request can take several seconds. Select a Windows voice for faster replies. Unsupported or failed neural synthesis falls back to Windows. Use **Voice & microphone** to preview voices, test input levels, and hold to talk. Check the transcript before sending.

For continuous sessions, enable the optional spoken interruption and use headphones. Say “Wait” during speech to stop the reply. The microphone is only monitored for this during active voice mode. To stop a task or sharing, press Ctrl+Alt+Y. Muting a reply keeps the current sharing session. Do not assume a stopped task undoes actions already completed.

Try **Open practice pads** in Yuri. Choose **Hands-free tasks across apps**, select Practice A followed by Practice B, approve, and request “Copy Message from app one to Message in app two”. Verify the second field before closing both windows. The practice pads do not save contents. Use the individual Remove control while idle. App numbering stays stable.

Select text in a supported window and press Ctrl+Shift+U to preview a draft. The selected passage is limited to 4,000 characters. Custom prompt and one-shot voice shortcuts are available in Windows & shortcuts. Global registration can fail if another app owns a shortcut.

## Chat and maintenance

- **Workspace** saves folders, per-project notes and bookmarks. Expand the reply tools to create a branch or pick two existing answers to compare. Project notes use context space. Avoid sensitive content.
- **Find** or Ctrl+Shift+F searches the current conversation. Ctrl+F finds conversations.
- **Temporary chat** keeps the thread in application memory. Switching chats discards it. Explicit actions like export, downloaded notes and file edits still create files.
- Select a text file or PDF with extractable text. Check the ranked excerpts before sending. Scanned documents require OCR. Page references are generated by a small model and can be inaccurate.
- **Back up** creates a portable JSON archive of saved chats, images, bookmarks and folder labels. **Restore** inserts new copies and leaves existing chats intact. Keep archives private. Very large archives should be split into individual exports.
- Choose **Settings → Verify models** to check both Qwen files. For a broken installation, point the startup recovery dialog to a trusted folder containing both original GGUF files or run the full Setup. Engine performance presets and idle memory release apply on restart.
- Installed Betas check for signed updates at startup and every 30 minutes. The first voice update adds new resources. The existing Qwen model files stay local. Pause and resume are available on transfers managed by Beta 10. The earlier Beta 9 updater cannot pause a download.

## Recognition language evaluation

Windows recognition in this build selects an installed English recognizer. The PC used in testing reported en-GB. The included Kokoro preset and pronunciation dictionary target English output. Hindi and mixed Hindi-English recognition remain experimental research. Do not route uncertain dictation directly to input actions. For a future evaluation compare Windows recognition where an appropriate locale is installed with a separately approved multilingual offline recognizer. Measure recognition accuracy, time to first transcript, memory, package size and false activations on consented or synthetic bilingual samples, including mixed app names.

## Windows acceptance checklist

Use a clean Windows 10 or 11 x64 profile, then a second profile with the previous beta. Verify hashes, start offline, send a short message and inspect an image. Test a damaged model in a disposable copy, an interrupted update, backup restoration, voice device removal, keyboard navigation and forced colors. Repeat the [window control checks](windows-compatibility.md) on screens with different scaling. Record unsupported apps and failed steps without including personal data.
