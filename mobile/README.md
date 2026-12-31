# X1 Chat for Android

[Download the public Android beta](https://x1-chat-0x-mudit.vercel.app/download/android) for 64-bit ARM or x86 Android devices. Open the APK in Android, then launch X1 Chat. No Expo Go, Ollama or account is required. You can skip Yuri setup and go straight to chat. Google sign-in is unavailable in this beta.

## Android 0.5.2

**Optional analytics** is off by default. Turn on Share usage statistics in Settings to report a random installation ID, platform, version, active days, startup time, model categories, Yuri use, crashes and update status. X1 Chat and Supabase receive no chat or voice content through this feature. Daily records expire after 90 days and inactive IDs after 365 days. Turn the switch off to stop reports and remove this ID from your device.

Install Beta 2 over public Beta 1 once. Keep the app installed to preserve downloaded models and chat history. In Settings, X1 checks for updates when opened and schedules checks about every six hours on unmetered networks. Android can delay background jobs. Use **Check for updates** to check immediately, including on mobile data.

On Android 12 and later, enable **Install in the background** and allow X1 to install updates when prompted. If Android needs confirmation, use **Install update** in Settings. You can switch off downloads and background installation at any time. GitHub and the website receive network requests for release files and metadata. No chat data is included.

### Publishing another Android beta

Increase both the three-part version and Android versionCode. Use the same package ID and release signing key. Publish a GitHub prerelease with tag `android-vX.Y.Z-beta.N` and an uploaded `X1-Chat-X.Y.Z-Android-Beta.apk` asset with a GitHub SHA-256 digest. Use a new version for every release, including fixes. Share the permanent download URL above. The website checks the public release list every five minutes. The updater checks the SHA-256, package, version, build number and signing certificate before offering the APK. A development-signed build cannot replace a public beta.

**Moving from a private preview?** This first public beta uses its own signing key. Android cannot install it over a debug-signed copy. Export important chats before uninstalling any private preview. Uninstalling deletes its local data and models. An exported Markdown file is a readable copy, not a restorable backup. Expo Go has separate storage.

The model is downloaded separately. The app starts with Qwen3.5 Low or SmolVLM Mini depending on available memory. Choose **Set up**, use **Local models** or send a first prompt. See [first message setup](#android-051) below.

## Run a native build

Use Node 24, Java 17 and Android Studio with a current SDK for Android. Use macOS and Xcode for iOS. From this directory run the following commands.

```sh
npm ci
npm run typecheck
npm test
npm run android
# On macOS
npm run ios
```

This app uses native code. Expo Go cannot load the inference or speech modules. The llama.rn installer downloads native libraries during installation. Allow several GB of disk space for the native build and model data. Run `npm run prepare` again after changing the desktop model list or icon.

## Android preview

After `npm ci`, run `npx expo prebuild --platform android --no-install` followed by `npm run preview:android`. This creates a development-signed ARM64 and x86-64 APK under `android/app/build/outputs/apk/release`. The preview uses the CPU engine and an optional accelerator for supported devices. It downloads model files only after you choose a model. Use your own release key for distribution.

## Android 0.5.1

Install the Android APK and open **X1 Chat** for on-device replies. Expo Go can preview model choices, but its selection and files are separate from the installed app.

Type a message and tap Send. If the selected model is missing, **Download & send** fetches its files from Hugging Face, verifies them and starts the model on your phone. Stay in the chat until the reply starts. Cancelling or a failed download leaves your text in the composer. If you leave the conversation during setup, return and tap Send again. You can also set up a model in **Local models** before typing. Once downloaded, a normal local chat works offline. Network actions such as searches and plugins are separate.

The first launch offers **Yuri setup**. You can leave with Back or Continue to chat. Reopen it in Settings or Talk to Yuri. **Allow voice permissions** requests just the missing microphone and notification permissions supported by your phone. Android may show separate dialogs, expire permissions or require you to change a denied permission in system settings.

### Using app controls

1. In Yuri setup, review the disclosure before opening Accessibility. Enable **Yuri app controls** yourself if you are comfortable with this access. Android or your administrator may restrict this for downloaded apps.
2. Return to **Choose apps**. Tap only trusted apps to allow them. Avoid sensitive apps. Tap again to remove access. To disconnect entirely, turn off **Yuri app controls** in Android Accessibility.
3. In chat, type “Open Clock then tap Timer” and review the steps. To speak, start hands-free in X1 and say “Hey Yuri, open Clock then tap Timer”. **Hey Yuri** or **Yuri** is always required for voice routines even when optional for conversation. Anyone nearby can speak this phrase. The phone must stay unlocked and the target app must be visible.
4. Chain up to eight explicit steps with “then”. Try “Open Clock then tap Stopwatch then open Calculator then tap 7”. Choose the exact installed app name. In a selected app, try “Hey Yuri, scroll down”, “Hey Yuri, go back” or “Hey Yuri, tap Search then type solar system”. Searching requires an empty focused field marked Search. Terms may be sent by the receiving app. Submit and review results yourself.

The supported controls include Clock tabs, calculator keys, media navigation, common tabs and search. Android must expose an unambiguous visible label or scroll area. Timed-out or failed routines stop without undoing earlier steps. Completion reports accepted actions, not the final state of a third-party service. Use the notification to stop a voice routine, return to X1 to stop a typed one or switch away from the target.

Accessibility grants broad system access. The service checks selected apps during direct commands and never sends window text to the model, plugins or network. Typed requests and results follow normal chat history settings. Keep confidential data out of commands. No screen capture, coordinate macros, background permission approvals or model-generated action plans are supported.

### One request for several apps

You can describe a supported task in one sentence without creating a workflow or downloading a chat model. Type it in chat and review the actions, or start hands-free and speak the request beginning with “Hey Yuri”. A spoken command can execute immediately. When several apps match a single request, pick one in the dialog or say “Hey Yuri, use Brave Browser” with the exact name within one minute. If a multi-part request is ambiguous, repeat it with specific app names.

| Try saying | What Yuri does |
| --- | --- |
| Hey Yuri, focus with Files for ten minutes | Opens Files and asks Clock for a ten-minute timer. |
| Hey Yuri, study photosynthesis on YouTube for 20 minutes | Opens a video search and requests a timer. Choose a video yourself. |
| Hey Yuri, find my documents about solar | Searches for “solar” in Files. |
| Hey Yuri, show my downloads then open Clock | Opens Downloads in Android Files and switches to Clock. |
| Hey Yuri, find Kyoto in Maps and YouTube | Opens two searches in order. Use Android Recents to return to the first. |
| Hey Yuri, find a playlist in Music | Tries a search in a selected app named Music. |

For other app names, try “Search [app name] for [query]”. Yuri uses a supported Android search action or looks for a single identifiable search control. It can fill an empty, labeled field. Some apps need a final tap on Search. Existing input is left alone. App names, English labels, Android version and app-specific behavior affect compatibility. This is a limited set of actions. Yuri cannot interact with every screen, solve arbitrary tasks, or run behind the lock screen.

### Optional shortcuts

In **Talk to Yuri → Save a shortcut** or **Workflows → New Yuri routine**, edit the name and request. Review the numbered actions before saving. Only workflows explicitly marked **Run with Yuri** are eligible. Disable that switch to keep a workflow as a normal prompt. Select the required apps in Yuri setup. Say “Hey Yuri, run Study mode” or type “Run Study mode” and review the plan. The sample opens Files and switches to the Clock stopwatch. The shortcut name must be unique.

| Example | Expected behavior |
| --- | --- |
| Show me the stopwatch | Open Clock and select Stopwatch. |
| Open Files then set a timer for 25 minutes | Open Files and request a timer from Clock. |
| Set an alarm for 7:30 AM | Request a specific local alarm time from Clock. |
| Search Files for solar | Open Files, tap Search and fill a compatible empty search field. |
| Search YouTube for urbanization | Open YouTube with a video search. |
| Find museums in Maps | Open a Maps search. |
| Get directions to Union Square in Maps | Open Maps with a destination for review. |
| Search Chrome for atmospheric science | Open Google results in Chrome. Brave and Firefox are also supported. |
| Draft a message in Messaging saying I am on my way | Open an unsent draft in the named SMS app. |
| Draft an email in Gmail saying Here are my notes | Open a draft for review. Add a recipient yourself. |
| Draft an event called Study group | Open the event editor in Calendar. Set the dates and save yourself. |

Commands are English. Use the exact launcher name with app controls. Direct requests depend on the named app having a compatible Android action. Timers and alarms use Android's SET_ALARM permission and a compatible Android, Google or Samsung clock app named Clock. These requests can take effect immediately. End a routine with a timer, alarm or draft. Clock handoff does not verify the resulting timer. Confirm the outcome in Clock before relying on it. Search terms and draft text go to the selected app, which may use its own online services. No contacts, SMS reading, calendar access or direct send permissions are requested.

Yuri checks the entire plan and the selected apps before starting. During execution, Android window changes prompt an early readiness check. Fallback checks slow down while waiting. The limits are 45 seconds per launch, 16 seconds for controls and two minutes total. Yuri stops on unexpected app changes, blocked controls or ambiguity. If a step fails, inspect the current screen before retrying. Previously completed actions are not rolled back.

### Other commands

You can try the following commands before installing a model.

| Request | What happens |
| --- | --- |
| What time is it? | Reads the local clock. |
| Take a note: buy milk | Keeps the note in the active conversation. Temporary chats still disappear. |
| Open Calculator | Looks for one launcher app with that name and asks before opening it. |
| Directions to Red Fort | Asks before opening Google Maps. |
| Share text: On my way | Opens Android sharing after approval. Choose the recipient yourself. |
| Open Brave and search for urbanization | Requests a search in Brave. Chrome and Firefox work the same way. |
| Open wikipedia.org then click English then find Science then take notes | Opens the X1 reader, asks before following a uniquely named link, finds the phrase and offers to copy an excerpt to a draft. |

The reader supports up to six steps on HTTPS pages. Choose an ambiguous result yourself. Dynamic sites, login prompts and verification screens can require manual interaction. Page imports use up to 6,000 visible characters. Choose **Save excerpts** for direct passages with the source, or **Draft** to review the text and ask a model for notes. Small models can misstate the page. Check generated notes against the source. Use the chat export action to share a Markdown copy. X1 cannot operate another browser's tab contents, submit purchases, or control arbitrary apps.

**Hands-free** requires Android 12 or later and an installed on-device recognizer. Choose a language in Settings and start while X1 is visible. Allow the microphone and notifications. Say “Hey Yuri” before each question or turn off that phrase in settings. During a session the phone transcribes locally before checking for the phrase. This is session-based recognition with pauses during replies. Automatic questions go to the local model. Voice routines in chosen apps run on your direct command. Review other external actions on screen. The speaker uses Android's selected speech engine. Use Stop Yuri in the app or notification, or say “stop listening” during a listening turn. Sessions end on screen off, after three minutes without a request or at 30 minutes. Android battery management or a speech service error can end a session sooner.

## Controls

- Open the menu for categories, chat history, search, workflows, plugins and settings. Press a chat title or pencil to rename, pin, move or export it. Branch or bookmark a message with the controls below it.
- Use **+** for images, sampled video frames, files and temporary conversations. Workspace edits up to six copies. Text files are limited to 150 KB. PDF imports read up to 30 pages or 150,000 characters from a text PDF up to 12 MiB. File reviews share 5,600 characters across all selected files. Share edits before closing the app.
- Tap the waveform for dictation or hands-free conversation. Commands use English. Language selection sets the speech recognizer and readout.
- Plugins support a single named string or a JSON argument object. Supply an optional bearer token only for a trusted HTTPS tool. Disconnecting removes its saved credential. OAuth-only plugins need a separate sign-in implementation. Review tool calls before sending them.
- Account linking uses Supabase when enabled. Local history is visible to anyone who can open the app on the same device. Signing in does not sync or back up chats.

## Scope

This is a public beta. Device memory is a rough guide. A listed model may still exceed per-process memory limits. Hardware acceleration, voice input and app controls depend on your phone. Include your Android version and selected model when [reporting a problem](https://github.com/0xMudit/x1-chat/issues/new). Remove personal information from screenshots.
