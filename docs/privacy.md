# X1 Chat for Windows privacy policy

This policy covers the public Windows desktop build maintained by [0xMudit](https://github.com/0xMudit). Local chat requires no account. The desktop app stores chats, settings, skills and any enabled memory on your PC. Use the app’s chat and privacy controls to remove saved content. Uninstalling can leave profile files and exported reports on disk.

## Studio and X1 Quick

Studio saves extracted document text on your PC until you clear the index. Scheduled prompts and their latest results are saved with your workspace. Remove them under Schedule. The selection shortcut reads selected text via Windows accessibility for local review without changing the clipboard.

Sync exports a password-encrypted copy of a selected text conversation. You can include memory notes and display preferences. Keep the passphrase separate from the file. The Android browser companion processes content on your device. The website host receives normal page requests. The companion does not upload your file or passphrase. Imported conversations and preferences are saved locally. Exported files remain until you remove them.

## Installation and updates

X1 checks [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) for releases and downloads updates. The first run downloads the starter model from [Hugging Face](https://huggingface.co/privacy) if it is missing. Additional catalog downloads follow your selections. These connections expose network details such as your IP address and the requested release or model to the host. They do not include your chat history. Local inference can run offline after setup.

## Optional sharing

- **Usage statistics** start off. When enabled, a random installation identifier, Windows platform, app version, model categories, Yuri use, startup timing and update or crash flags go to X1 through [Vercel](https://vercel.com/legal/privacy-policy) and [Supabase](https://supabase.com/privacy). The project owner sees aggregate reports. They exclude prompts, file contents, recordings, credentials and crash dumps. The server hashes the identifier and uses a daily network hash for rate limiting. Hosting providers can keep request logs. Daily activity expires after 90 days and installation records after 365 inactive days. Turn off **Settings → Privacy → Share usage statistics** to stop reporting and remove the local ID. This does not erase past reports. See [reporting details](analytics.md).
- **External models** receive the prompt, relevant recent messages, active skill instructions and authentication information needed for the request. Review your chosen provider’s policy before connecting it. Examples include [OpenAI](https://openai.com/policies/privacy-policy/), [Anthropic](https://www.anthropic.com/legal/privacy) and [Groq](https://groq.com/privacy-policy). Select **Local** to use the downloaded model. Remove saved provider keys in settings.
- **Search and plugins** can send queries, locations, tool inputs or messages to selected services. These include [Open-Meteo](https://open-meteo.com/en/terms), [Google](https://policies.google.com/privacy), [Wikimedia](https://foundation.wikimedia.org/wiki/Policy:Privacy_policy), [Crossref](https://www.crossref.org/privacy/), [Brave](https://brave.com/privacy/), [Notion](https://www.notion.com/privacy) and [Discord](https://discord.com/privacy). Custom servers and sites opened by browser tasks have their own policies. Check the destination and permissions. Disable automatic weather or revoke remembered plugin permissions in settings to change future behavior.
- **Yuri and Napolean** can process microphone input, shared windows, local file names and app controls according to your choices. Local speech recognition runs on this PC. Stop listening or sharing when finished. A requested search, browser action, message or transfer to another app may share information with the receiving service. Review the destination before proceeding.

For questions, contact the maintainer through the [project repository](https://github.com/0xMudit/x1-chat). Do not put chats, credentials, personal files or installation IDs in public issues. See the [code signing policy](code-signing.md).
