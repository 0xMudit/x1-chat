# Beta 10 checks for Windows

## Download by keyboard

1. Open the [download page](https://x1-chat-0x-mudit.vercel.app/download). Press Tab to move forward and Shift+Tab to move back. Check that each focused control is visible.
2. Find **Download for Windows** and press Enter for a new installation. If X1 is already installed, read the upgrade section first. The second installer link is for Beta 3.
3. Tab to **Copy installer SHA-256**. Press Space and check for “Copied”. A browser may block clipboard access. In that case, select the code and copy it manually.
4. Expand **How to check in PowerShell** with Enter. Follow the command shown for this version. Compare all 64 characters, ignoring letter case. Discard a mismatched download.
5. Follow **Release notes**. Check that the matching version is visible. Copy its link to share that specific release.

## Set up speech

Open Windows Settings and search for **Speech**. Select an installed English speech language. If none is installed, go to **Language & region**, open an English language’s options and install speech recognition. Allow microphone access for desktop apps under Windows privacy settings. Restart X1 Chat after changing installed languages.

Use **Voice & microphone** to check the selected input and preview a voice. Test “What time is it?” before authorizing any actions. Check Windows Sound settings if the input meter stays flat. An installed Windows reading voice and a speech recognizer serve different purposes. The Film preset supplies spoken output only.

## Clean Windows test

- Start from a clean Windows x64 VM snapshot. Note OS version, language, RAM, scaling and available space. Leave developer tools and model servers uninstalled.
- Verify the Setup file. Disconnect the network and install. Check the first-run guide appears once, then test a local text message, an image, voice playback and a temporary chat. Quit and relaunch. Confirm saved chat history and absence of the temporary conversation.
- Reconnect and try a study workflow with sample data. Cancel once, then approve. Verify the file in Downloads and follow its source links. Keep personal data out of recordings.
- On another snapshot install the previous beta. Record both GGUF hashes. Reconnect and allow the app to stage the signed patch. Quit normally, wait for installation and reopen. Check the version, both hashes and existing chats. Repeat with interrupted connectivity. Restore snapshots between independent cases.
- Record failures separately for missing microphones, unavailable recognition, high contrast, keyboard access and two displays. Use the [window checklist](windows-compatibility.md) for input tasks.

## Follow a local chat request

1. The composer passes the user input to [useGenerate](../hooks/useGenerate.ts). Explicit supported web requests take a separate approval path through [research](../desktop/research.cjs).
2. Regular chat selects recent messages and sends the text and any image data to the local [chat route](../app/api/chat/route.ts). The route bounds the prompt, checks eligible cached responses and streams a reply from the local engine on a cache miss.
3. The client reads the stream, updates the assistant message, and handles Stop. The [store](../store/index.ts) manages conversation state. The [workspace](../lib/workspace.ts) also saves settings and drafts through a separate route. Use synthetic prompts to inspect the process.

## Review a visual change

For the Windows app, capture the changed state at normal and enlarged text sizes in both themes. Check keyboard focus, a narrow window and long labels. For the website, run the production build, check desktop and mobile widths, test reduced motion and verify the download links against the current release. Include before and after images, viewport sizes, keyboard steps and any untested states in your pull request. Use test profiles and remove local paths, names and chats from screenshots.
