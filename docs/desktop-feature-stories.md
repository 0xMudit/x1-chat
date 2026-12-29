# X1 Chat desktop feature stories

These stories describe the Windows desktop experience. **Local** means implemented on the personal chat branch and awaiting release. **Existing** covers behavior documented for the desktop app through Beta 18. Each row gives the user goal and a way to check it. Android has a separate build and release process.

## Local · Home and navigation

| ID | As a desktop user, I want to… | Acceptance check |
| --- | --- | --- |
| H1 | Open to a quiet landscape and a short thought | The sunset, readable quote and message box appear together in both themes without downloading art. |
| H2 | See a different thought each time I open the app | A fresh workspace opens at quote 1. Each launch or full reload advances once. Quote 1 follows 1,000. A new chat keeps the current quote. |
| H3 | Know whether I am in a category or temporary chat | The category name or temporary chat notice replaces the quote. |
| H4 | Choose a starter without sending it immediately | Four editable prompts appear. Shuffle switches to four more. Selecting a prompt fills the composer. |
| H5 | See what X1 remembers without losing a draft | Memory on or off opens the Chat settings directly. Back to chat preserves the draft. Temporary chats hide the shortcut. |
| H6 | Use the same controls in smaller windows | The cards change to two columns and compact buttons retain accessible names. |

## Local · Personalization and privacy

| ID | As a desktop user, I want to… | Acceptance check |
| --- | --- | --- |
| M1 | Introduce myself once | “Call me Mira” followed by “What’s my name?” in a different saved chat returns Mira. Correcting the name replaces the prior value. |
| M2 | Give the assistant preferences | Short supported statements about language, location, work, study or response style appear under Review memory. Relevant profile details accompany later local prompts. |
| M3 | Recall earlier questions | “What did I ask earlier?” lists up to eight remembered questions, newest first. Up to two related questions can inform a later answer. |
| M4 | Inspect or correct what was saved | Review memory shows the saved count, item types and editable text. Up to 24 items persist locally. |
| M5 | Remove an item or clear everything | Forget removes one item. Clear memory asks first and preserves the original chats. Deleting a source chat also removes its memory items. |
| M6 | Pause personalization without losing my list | Turning off memory stops new learning and recall. Turning it on makes the retained list available again. |
| M7 | Have a private conversation | Temporary chats neither use nor add memory. Attachments are excluded from automatic learning. |
| M8 | Keep the profile on this computer | Reloading restores the profile from local storage. Search providers receive no profile or chat history. Anyone using the same desktop profile can access its saved memory. |

Memory uses recognized phrases and local context. It does not retrain the model. Filtering common sensitive values is best effort. [Examples and limits](personal-chat.md)

## Local · Online search

| ID | As a desktop user, I want to… | Acceptance check |
| --- | --- | --- |
| S1 | Search for one message | The Search button updates the prompt and shows the selected provider. It resets after submission. “Search online” also works as a text command. |
| S2 | Check today’s weather in JBP | The app resolves JBP to Jabalpur, names the location and reports local time, conditions, temperature, humidity, daily range and precipitation probability when available. |
| S3 | Choose whether weather searches ask every time | Automatic weather is off by default. Enabling it skips confirmation for city searches in saved chats. Temporary chats still ask. |
| S4 | Look up a topic with sources | “Search online: photosynthesis” returns linked Wikipedia extracts and attribution. |
| S5 | Read recent headlines | “Search online: Jabalpur news” returns up to five Google News links with dates when available. |
| S6 | Decide what goes online | Review the destination and exact query before sharing. Cancelling sends no query. Explicit search mode rejects attached files and plugin mentions. |
| S7 | Know when live information is unavailable | Missing cities, provider failures and empty results give a clear next step. A failed lookup does not produce a fabricated live answer. |
| S8 | Ask a follow-up without slowing later conversations | Keep the full search result in the chat. Pass a short excerpt without long tracking links to the immediate follow-up. Omit older lookup results from model context. |

## Existing · Conversations and workspace

| ID | As a desktop user, I want to… | Acceptance check |
| --- | --- | --- |
| C1 | Chat offline after setup | Download the initial model and image support once. Reopen a saved chat and send a local prompt offline. |
| C2 | Control replies | Watch streaming text, stop or regenerate a reply and copy the result. Scroll up without losing the reading position and jump back down. |
| C3 | Work while a reply is running | Switch chats while generation continues. Another local request waits in the queue. |
| C4 | Organize conversations | Create, rename, pin, branch or delete chats. Search titles, search inside a chat and collapse the sidebar or groups. |
| C5 | Maintain context by project | Create a category, add instructions and drag conversations into or out of it. Replies use the assigned instructions. |
| C6 | Return to important work | Find bookmarked messages and compare branches in Workspace. Export a conversation as Markdown or JSON. Back up and restore saved chats. |
| C7 | Discuss local documents and images | Attach supported images or text-based files. Check file size, edit images and inspect the selected excerpts. |
| C8 | Review code safely | Select up to six eligible local files. Review one small file edit and approve the save. The editor keeps a backup. |
| C9 | Reuse prompts and workflows | Save an instruction preset or edit a workflow starter before submitting it. |
| C10 | Adjust reading and navigation | Change theme, text size, contrast and motion. Navigate with keyboard shortcuts and use full-page settings. |

## Existing · Yuri, browsers and integrations

| ID | As a desktop user, I want to… | Acceptance check |
| --- | --- | --- |
| Y1 | Speak or type to Yuri | Open Yuri from chat or a shortcut. Use hold-to-talk, continuous voice or the wake phrase with a supported recognizer. |
| Y2 | Tune voice and microphone | Choose an input and voice, adjust speed, test the microphone and review experimental language options. |
| Y3 | Use Yuri while working elsewhere | Enable background mode and access the floating prompt or keyboard shortcut while another application is active. |
| Y4 | Control a shared app with oversight | Select a window, review proposed steps, pause or stop a task, and check recent activity. |
| Y5 | Work across supported browsers | Run a reviewed task in Brave, Chrome or Firefox. Continue within the session or close the task browser. Some sign-ins and page controls need manual handling. |
| Y6 | Save research notes | Approve a topic and browser. Check the local text file for study notes, source links and the retrieval date. |
| Y7 | Connect external tools | Configure Google Drive, Brave Search, Notion, Discord or a compatible MCP server. Select an enabled tool with @ and review the request before it runs. |

## Existing · Models, startup and maintenance

| ID | As a desktop user, I want to… | Acceptance check |
| --- | --- | --- |
| D1 | See startup progress | The native Windows loader appears while the local server and model prepare. Cancel startup or continue into a maximized window. |
| D2 | Pick a model suited to my PC | Review hardware guidance, download an optional model with progress, switch models, inspect storage and run a speed test. |
| D3 | Use available acceleration | Check compatible Vulkan acceleration and fall back to CPU when necessary. Review response speed and token counts. |
| D4 | Control response limits | Adjust context size, maximum output and temperature. Apply custom instructions or a preset. |
| D5 | Stay up to date without repeating large downloads | Check for updates, view the changelog and verify a compatible update reuses existing model files. |

## Release checks still needed

1. Review the default-on memory behavior on shared computers and test corrections, deletion and conflicting preferences with more local models.
2. Confirm provider terms and capacity for the intended rollout, including commercial use of weather data. Verify ambiguous place names and network failures.
3. Test the packaged Windows build with native Yuri, the model picker, accessibility settings and the updater. Verify a Beta 18 upgrade retains chats and model files.
4. Review and merge the branch, publish the signed beta through GitHub Actions and verify the public download and update feed.
