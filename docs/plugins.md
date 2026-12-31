# Plugins in X1 Chat for Windows

In Beta 16, open **Plugins** in the sidebar or **Settings → Connections**.

## Try a public plugin

Choose **Enable** and review the server address. X1 checks that the expected tool is still available before saving it. Return to chat, type `/` and pick a suggestion with the mouse or arrow keys and Enter. Use Escape to close suggestions.

| Try this message | What you get |
| --- | --- |
| `/learn What is DNS?` | A search of [Microsoft Learn](https://learn.microsoft.com/en-us/training/support/mcp) |
| `/cloudflare How do I configure DNS records?` | Results from [Cloudflare Docs](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/) |
| `/deepwiki modelcontextprotocol/typescript-sdk` | An outline of the documentation for a public repository indexed by [DeepWiki](https://docs.devin.ai/work-with-devin/deepwiki-mcp) |

For supported read-only lookups, start a saved chat message with the plugin name, such as /notion. Choose **Always allow** once to skip repeat approvals for that exact connection and operation on this PC. To reset, choose **Ask every time** in **Settings → Connections** or disable the plugin. Temporary chats, voice requests, custom tools and message sends still ask.

Review the destination, tool, saved inputs and message before approving. Each message can use one plugin. The plugin receives your request without the mention. Category instructions, chat history and attachments stay out of that request. A tool result appears directly in the chat. Saved chats retain those results.

## Connect your own account

Choose an app in **Connect with an access token**. The picker fills in its server address. Check it against the provider's documentation before entering credentials. Use the narrowest access needed for your task.

- [GitHub](https://github.com/github/github-mcp-server) accepts a personal access token for its remote server.
- [Linear](https://linear.app/docs/mcp) requires a compatible access token.
- [Google Workspace](https://developers.google.com/workspace/guides/configure-mcp-servers) has separate entries for Gmail, Drive, Docs, Sheets, Slides, Calendar and Chat. Enable the relevant service in your Google Cloud project and use an OAuth access token with the required permissions. Your administrator may restrict access.

These templates supply the endpoint. They require your own credentials and a compatible tool. Replace expired tokens in **Manage**. For Google Drive metadata searches, the separate Google Drive connection also offers sign-in with a desktop OAuth client.

## Configure a tool

1. Use a template or choose **Add MCP plugin**. Give the plugin a unique name such as `RepoHelp`. For a custom plugin enter a trusted Streamable HTTP endpoint. Use HTTPS for remote servers. Local loopback servers may also use HTTP.
2. Click **List tools**. Select a tool and the text field that should receive your message. Fill in its other required text fields. For example, DeepWiki’s `ask_wiki_question` can use `question` for messages and a fixed `repoName` such as `modelcontextprotocol/typescript-sdk`.
3. Choose **Save connection**. Try `/repohelp How do I initialize a client?` in chat. To use another tool from the same server, add it under a different name.

A plugin maps to one tool. Tools requiring non-text inputs, servers launched by command line and interactive browser authorization for arbitrary servers are outside this picker’s scope. If no tool is selectable, check the schema and permissions.

Connections are encrypted for the current Windows account. Keep secrets in the credential field and out of chat and saved tool inputs. Disable a plugin with its switch to hide it from suggestions and block requests. Choose **Manage → Disconnect** to remove the local connection. Revoke access with the provider if needed.
