# Windows Beta 26

## Beta 26 · Start writing sooner

- Start a draft in the Windows startup window. Your text carries into the new chat for review. Nothing is sent automatically.
- On repeat launches, read conversations while the local model starts. Scroll through earlier messages in smaller groups and jump back to the latest reply.
- Use an API model in another chat while a local reply is running. Each request keeps its own destination. Temporary chats stay local.
- PCs with up to 8 GiB of RAM default to automatic idle release unless you saved a preference. Typing a local prompt can wake the model early without forwarding your text.
- Yuri can prepare the next English voice turn during a live session. Preparation does not open the microphone.
- Beta 25 installations can receive a small patch when the installed files match. Quit normally after staging or choose Restart to update. The updater reuses both local model files.

## What happens at startup

The native window accepts one line of up to 4,096 characters. Closing this window cancels startup and discards that line. On a successful handoff, the line follows an existing new-chat draft. Review the destination before sending. The full workspace, chat history and inference engine have separate startup times. A first install still needs the verified starter download.

## Long conversations

X1 mounts a group of 60 messages around the current reading position. Scrolling, Find in this chat and bookmarks use positions in the whole conversation. Printing temporarily renders the full chat and can require extra memory. Large histories and attachments still take time to read from local storage.

## Memory and voice

Choose Settings → Performance to change idle memory release. Automatic mode chooses two or ten minutes based on available RAM at startup. A sleeping model takes time to load again. Typing can start that work using a fixed local tokenizer request. Your keystrokes are never sent to the model by this warm-up. Choose Keep in memory to avoid idle unloading and restart after changing the setting.

English follow-ups can reuse one prepared recognizer for up to 30 seconds in a live voice session. Low free memory, a different microphone or different commands may require a new recognizer. The next listen request is still required before opening the input device. Other languages use their existing recognition path.

## Updating

The built-in updater verifies the signed release metadata and checks the installed files before choosing a patch. If the files differ it can download the larger app update. Both paths reuse intact local model files. A missing or damaged model may require repair. Windows can show an unknown publisher warning.

See the [testing guide](testing.md) for reproducible checks.
