# Napolean for Windows

This is a local preview with its own chats, permissions and model files. Open the executable inside its win-unpacked folder and keep the files beside it.

## First launch

Choose the access you want or select **Allow all three**. **Skip** leaves Napolean disabled. Use **Settings → Yuri → Napolean** to change access. This controls Napolean only. Windows permissions, Yuri microphone access, window sharing and individual browser task reviews are separate.

## Try these prompts

| Request | What to expect |
| --- | --- |
| Find PDFs over 10 MB in Documents | Lists up to 25 of the largest matches in the folder and subfolders. |
| List images at least 2 MiB in Pictures | Includes files exactly at the specified size. |
| Open Calculator then open Downloads | Opens both in order. Up to four local steps can be joined with “then”. |
| Go online and buy me a pair of running shoes | Opens Google Shopping results in the default browser. Choose a product and complete checkout yourself. |
| Buy me a jacket on Amazon | Opens Amazon.com search in the default browser. |
| /napolean browser task open example.org then read page | Reviews the steps and uses a separate supported task browser. |
| /napolean shared apps copy Message from app one to Message in app two | Uses only the windows already shared in Yuri’s hands-free session. |
| /napolean | Shows examples. |

Voice commands can start with “Napolean”. Stop a running chat task with the stop button. Use Ctrl+Alt+Y to end an active hands-free session. Windows that have already opened may remain open.

## Privacy and limits

Searches inspect names, paths and sizes locally. They skip links and report incomplete scans. Each scan is limited to 30,000 entries or around 15 seconds. MB means 1,000,000 bytes and MiB means 1,048,576 bytes. File results are saved in the current conversation unless you use a temporary chat. Send web searches separately. Web providers see your search terms.

Napolean supports the actions above. It cannot control arbitrary software or make purchases for you. A separate reviewed task browser can work with supported sites in Chrome, Brave or Firefox. The same restrictions as Yuri apply.

## Switch chat providers

Select **API** beside the prompt or type **/api** and press Enter. Choose a saved model or add a connection in the dialog. Never paste API keys into the conversation. Use **Local** or **/local** to return to the downloaded model. Switching with the buttons keeps the draft. Temporary chats and Yuri use the local model. Providers may charge for requests.
