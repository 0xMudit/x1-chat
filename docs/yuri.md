# Yuri on Windows

Yuri is the voice and computer-control assistant in [X1 Chat](https://x1-chat-0x-mudit.vercel.app/download). X1 runs English speech recognition on your Windows PC. You can type without a microphone. The first launch downloads the model and vision projector.

## Working across windows in Beta 23

Share only windows you want Yuri to use. Review any proposed actions. The floating indicator shows the current step. Yuri can retry a temporarily busy scan once. After an eligible interruption, correct the window and say “resume task” within fifteen minutes. Review the remaining steps. Yuri checks earlier written fields and stops if they changed. An uncertain write or click requires manual review. Stopping or removing access clears recovery information.

With wake listening enabled, try “Hey Yuri open Calculator” in one breath. For longer commands, say the wake phrase first and wait for listening. The optional multilingual pack recognizes additional Hindi and Hinglish phrases such as “kaam jaari rakho” to resume.

## Your first request

Click **Talk to Yuri** for immediate listening. Use **Stop Yuri**, say “stop Yuri” or press **Ctrl+Alt+Y** to end the session. Check uncertain transcripts inline.

For a wake phrase instead, follow these steps.

1. Open **Settings → Yuri**. This section also contains microphone tests, voice settings, window sharing and shortcuts.
2. Choose **Hey Yuri** to enable local wake listening for this session. Wait for **Say “Hey Yuri”**.
3. Say **“Hey Yuri”** on its own. When the status changes to **Listening**, ask **“What time is it?”**.
4. Wait for the reply. After a brief pause, Yuri listens for the wake phrase again. Choose **Pause voice** or press **Ctrl+Alt+Y** when finished.

Speak the phrase and the request separately. The recognizer can take several seconds to start. Uncertain commands may appear as text for review. If you prefer to talk without a wake phrase, select **Continuous voice**. It listens again after each reply.

## Choose how to reach Yuri

| Goal | Control |
| --- | --- |
| Type from another program | Ctrl+Shift+Y, then type in the Yuri panel |
| Say one command | Ctrl+Alt+Space, then wait for Listening |
| Keep a prompt above other apps | Run in background, then drag the title bar |
| Pause listening while you write | Begin typing in the floating panel. Send or clear the draft to resume |
| Return to the main window | Open X1 on the floating panel, or left-click the tray icon |
| End an active session | Ctrl+Alt+Y, the floating Stop button or Stop Yuri in the tray |
| Exit and release the model | Right-click the X1 tray icon and choose Quit X1 Chat |

Global shortcuts work while X1 is running. Check **Yuri → Windows & shortcuts** if another app owns a combination. You can always use the tray menu. The first-run guide or another open dialog can block a shortcut until dismissed.

## Tray and startup

Open **Yuri → Windows & shortcuts**. Both preferences are optional and off by default.

- **Keep X1 in the tray on close** stops the current Yuri session and hides the window. The model stays in memory. Use **Run in background** instead to continue an active conversation.
- **Start in tray at sign-in** applies to installed Windows builds. Sign-in starts the model with the main window hidden. Microphone and screen access stay off. Turn the option off here or manage startup apps in Windows Settings.
- When an update is ready, choose **Restart to update** or **Quit X1 Chat**. Hiding the window leaves the current version running.

## Work with windows

**Share window** is for one selected window. After you approve, ask “Describe this window” or “Click Message then type hello”. Review every proposed action and its target before choosing **Review & run**. Single-window review supports up to eight actions.

**Hands-free tasks across apps** can work with up to six chosen windows. Choose only the windows you trust, read the Windows consent dialog and confirm the list. The initial count shows the controls and editable fields visible to Windows. Use the app numbers in your requests. In two disposable test forms with empty fields named Message, try these commands in order.

1. “Type lavender into Message in app one.”
2. “Copy Message from app one to Message in app two.”
3. “Read Message in app two.”

Yuri can fill empty fields in approved apps without a second prompt. Some controls or plans need separate confirmation. Apps can synchronize entered data. Keep passwords, payments and private information out of shared windows. Recognition and sensitive-field detection can make mistakes. Review every result. A stopped task can leave partial changes.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No speech input | Check the Windows default microphone, desktop microphone permissions and installed English speech recognition. Try the typed prompt. |
| Voice recognized incorrectly | Use a short command, reduce background noise and wait for Listening. Check the transcript before approving anything. |
| No controls found | Make sure the target is visible. Custom graphics and some elevated apps may expose few controls. Try a description or complete the step manually. |
| Focus changed | Bring the chosen window forward. Inspect what already changed and retry only the unfinished step. |
| Shortcut unavailable | Close the conflicting program and restart X1 or use the tray menu. |
| X1 appears to be closed | Look under hidden Windows tray icons. Click the X1 icon to reopen. |

Voice and sharing sessions expire after 30 minutes. Locking the computer, sleeping, quitting or stopping ends access. Wake mode does not resume automatically at sign-in. X1 sends no voice recording to a cloud speech service. Web searches, update checks and actions in connected apps can use the network.

[Report an issue](https://github.com/0xMudit/x1-chat/issues/new) with the Windows version, X1 version, input mode and a safe example. Remove private details from logs and screenshots.
