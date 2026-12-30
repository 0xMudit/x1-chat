# Memory and search

## Skills and commands in Windows Beta 21

Use the sparkle button beside the model name. Search 100 built-in skills by domain or choose **New skill**. A skill is a set of instructions applied to one message. Choose **Use** and add your task, for example `/flashcards How do plants make food?`. Manage personal skills under **Settings → Skills**. Skills cannot grant permissions or run terminal commands.

## Local terminal

Enter `/cmd open` and choose a local folder. Only direct children of that folder are available. The session ends when you type `/cmd close` or quit the app. Ordinary chats save both input and output. Use a temporary chat to avoid retaining the exchange.

| Request | Result |
| --- | --- |
| `/cmd dir` | List up to 120 visible names |
| `/cmd find report` | Filter names in the folder |
| `/cmd type notes.txt` | Read up to 6,000 characters of a supported text file under 64 KiB |
| `/cmd mkdir drafts` | Review and create a folder |
| `/cmd create ideas.txt &#124; First idea` | Review and create a new text file without replacing an existing one |

The Windows directory command runs with a fixed argument list. Other operations use file APIs. Paths, scripts and arbitrary shell expressions are excluded.

## API models

Open **Settings → API models** and paste your API key. X1 suggests a provider locally for recognizable key prefixes. If several services use the same key format, choose the one that issued it. Check the destination and confirm **Find models**. Search the list and click **Use** to switch text chat. If the service does not list models, choose **Enter model ID** and then **Add and use**.

For other services, choose **Custom endpoint**. Enter an HTTPS base such as `https://api.example.org/v1` or a full endpoint. Select the provider’s request format (Chat Completions, Messages or Responses) and authentication header (Bearer token, x-api-key or api-key). Keep credentials out of the URL. A provider with a different protocol requires a compatible gateway. Use **Switch to local** above the composer to return to your downloaded model.

Keys stay in memory by default. Fully quit to clear session keys. Opt into encrypted storage to restore a connection for this Windows user on launch. Remove it in Settings to forget it. Turn off streaming when connecting to servers that only support full JSON replies. Closing to the system tray keeps X1 running. The provider receives the current text, the selected skill instructions and up to five immediately preceding exchanges from the same API model. Usage can incur charges. Temporary chat and Yuri use local inference. Switch back to local before adding images or documents. External plugin and search commands have their own sharing rules.

## Prompt suggestions

Press Tab to complete a draft or Escape to dismiss. In **Settings → Chat**, turn off **Learn from sent prompts**, forget individual examples or clear the list. Up to 40 short examples on this PC help rank completions by frequency, recency, conversation and category. Temporary chats skip learning. The list belongs to the local desktop profile and may contain personal text.

## Local memory

Try “My name is Mira” in a saved chat. Start a new chat and ask “What’s my name?” or “Greet me by name.” To check earlier prompts, ask “What did I ask earlier?”

X1 recognizes short statements such as “I prefer short replies”, “Reply in Hindi”, “I live in Jabalpur” and “Remember that I study physics”. It keeps up to 24 items, including up to eight recent questions, in the local workspace database. The model receives relevant context when it answers. Its weights stay unchanged.

In **Settings → Chat → Personalization**, pause memory, edit individual items, forget them, or clear the list. Disabling memory preserves the list for later. Removing a source chat removes its saved entries. Clearing memory leaves the original chat histories intact. Temporary chats neither read nor add to this list.

People sharing the same desktop profile share its local memory. Avoid sensitive details. Automatic filtering is limited and cannot catch every private value.

## Search online

- Ask “What is today’s weather in JBP?” to look up Jabalpur, India. Check the displayed location and local time. For ambiguous names, add a country or region after a comma, such as “Paris, France”.
- Type “Search online: photosynthesis” for linked Wikipedia extracts. Try “Search online: Jabalpur news” for Google News headlines.
- For wider web results, enable the existing Brave Search connection in **Settings → Connections** and use @Brave.

Review the destination and query before sending. Only the search phrase or city goes to the search provider, along with ordinary connection information such as the IP address. A weather lookup also sends the resolved coordinates to Open-Meteo. In **Settings → Chat**, automatic weather lets saved chats skip the confirmation for city lookups. Temporary chats always ask. Search results in saved chats remain in their history.

The keyless weather endpoint is for [non-commercial use under the Open-Meteo terms](https://open-meteo.com/en/terms). Review the provider agreement before commercial distribution.
