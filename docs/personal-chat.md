# Memory, search and opening quotes

## Local memory

Try “My name is Mira” in a saved chat. Start a new chat and ask “What’s my name?” or “Greet me by name.” To check earlier prompts, ask “What did I ask earlier?”

X1 recognizes short statements such as “I prefer short replies”, “Reply in Hindi”, “I live in Jabalpur” and “Remember that I study physics”. It keeps up to 24 items, including up to eight recent questions, in the local workspace database. The model receives relevant context when it answers. Its weights stay unchanged.

In **Settings → Chat → Personalization**, pause memory, edit individual items, forget them, or clear the list. Disabling memory preserves the list for later. Removing a source chat removes its saved entries. Clearing memory leaves the original chat histories intact. Temporary chats neither read nor add to this list.

People sharing the same desktop profile share its local memory. Avoid sensitive details. Automatic filtering is limited and cannot catch every private value.

## Search online

- Ask “What is today’s weather in JBP?” to look up Jabalpur, India. Check the displayed location and local time. For ambiguous names, try a full city name.
- Use the globe for one message, or type “Search online: photosynthesis” for linked Wikipedia extracts. Try “Search online: Jabalpur news” for Google News headlines.
- For wider web results, enable the existing Brave Search connection in **Settings → Connections** and use @Brave.

Review the destination and query before sending. Only the search phrase or city goes to the search provider, along with ordinary connection information such as the IP address. A weather lookup also sends the resolved coordinates to Open-Meteo. In **Settings → Chat**, automatic weather lets saved chats skip the confirmation for city lookups. Temporary chats always ask. Search results in saved chats remain in their history.

The keyless weather endpoint is for [non-commercial use under the Open-Meteo terms](https://open-meteo.com/en/terms). Review the provider agreement before commercial distribution.

## Opening quotes

An offline collection of 1,000 original, template-based lines replaces the default heading. The first launch shows entry one. Each new app session or full reload advances once, returning to one after 1,000. Creating additional chats in the same session leaves the quote unchanged. Category and temporary chat headings still show their original context.
