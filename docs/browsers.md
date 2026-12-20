# Browser workflows in Beta 12

## Start a task

Install Firefox, Brave or Google Chrome in a standard Windows location. X1 does not change the Windows default. Choose **Workflows → Browser · Multi-step task** in Chat or Yuri. Choose a browser, enter the site and separate your instructions with “then”. Save a named copy to reuse the template. For spoken requests, select Yuri and use the microphone or turn on continuous voice. Review uncertain transcripts before sending.

Try these requests individually.

- “Browser task in Brave, open x1-chat-0x-mudit.vercel.app/download then find Windows then list links”
- “Continue browser then summarize then save notes”
- “Browser task in Chrome, open wikipedia.org then search for urbanization then summarize”
- “Browser task in Firefox, open github.com then list controls”
- “Close task browser”

The review dialog shows the proposed plan. Select the browser to start or Cancel to leave it unopened. Each new plan opens a clean temporary profile and replaces the earlier task window. **Continue browser** works across Chat and Yuri, including across conversations. Check the displayed page before approving. Avoid switching X1 conversations while a task is running. The window closes after ten idle minutes, when you close it or when X1 quits. Use Stop task or Ctrl+Alt+Y while running. This cannot undo previous actions. A task times out after five minutes.

## Supported steps

| Request | What happens |
| --- | --- |
| Open example.org, new tab example.org | Open a public address in this window or a new tab |
| Go back, go forward, next tab, previous tab | Navigate inside the task profile |
| Scroll up, scroll down, hover over Gallery | Navigate within the page |
| List controls, list links | List up to 40 named controls or 20 links |
| Click Learn more, click the second link, click first result | Match a named control or a numbered link. Results require heading links |
| Fill Topic with Cities, type Cities into Search, press Enter | Enter text in an empty field or submit the active text field |
| Search for urbanization | Type into a search field and press Enter. At the beginning of a task this opens Google |
| Select Advanced from Level, check Examples, uncheck Examples | Use a native dropdown, radio button or checkbox |
| Wait for Results, find Climate | Wait up to eight seconds for a matching label or visible text |
| Read page, read Introduction | Return a visible excerpt or named control text |
| Summarize, save notes | Summarize locally, then write a new plain-text file with the source address to Downloads |

Quote text that contains “then”. Use up to 12 steps and 1,000 characters per request. The local model may propose a rewrite of an explicit task it cannot parse. Check every proposed step. Page text is only used for reading, finding and summarizing. The planner does not receive website instructions. If the target is ambiguous or changed, inspect the current page and use “Continue browser” with a narrower request. A completed step means the browser action ran. Verify the website’s actual response.

## Privacy and limits

- A browser task uses a separate window without the passwords, cookies, extensions or tabs from your normal profile. Websites still receive network requests and any data you enter. Do not use confidential material or enter sensitive credentials. Avoid pages that ask for identity checks, payments or downloads. Protected-field checks are best effort.
- X1 requests additional approval for clicks, typing, selection, submissions and saving files. The site can react immediately to navigation or text input. X1 never needs a browser extension or a user-configured debugging port.
- Notes use up to 30,000 characters of visible page text. A summary uses up to 6,500 input characters and can be inaccurate. Saved references omit query strings. Read page returns up to 4,500 characters. Chat can retain browser results in conversation history. Temporary chat does not erase files you save.
- This beta handles named controls in the main document and open shadow roots. Embedded frames, unlabeled canvas controls, browser permission prompts, CAPTCHAs and sites that reject automation may stop a task. It does not promise success on every site. Use your own browser for sensitive or unsupported steps.

## Test the driver

After a production build and `node scripts/prepare-server.mjs`, run `node scripts/test-browser-workflows.cjs` on Windows. It detects supported installed browsers and runs disposable form, reading, navigation, cancellation and changed-control checks. This test intercepts its own sample pages. No personal profile is needed.

## Single commands from Beta 11

X1 Chat and Yuri support **Firefox, Brave and Google Chrome** on Windows. You can keep any Windows default browser. X1 checks standard installation folders for the three supported apps. Launching a search or opening a web link asks which installed browser to use. Naming a specific browser limits the approval to that browser. Cancel leaves the request unsent. A portable or custom installation may need to be opened manually for navigation.

## Try a search

1. In Chat or Yuri, select **Workflows → Research · Save notes**.
2. Enter **urbanization**. Choose a browser now or at confirmation. To keep this choice, give your pattern a name and select **Save pattern**. You can also type or say “Open Firefox and search Google for urbanization and download notes”.
3. Review the prompt and send it. Check the topic and selected browser in the approval dialog. Choose the browser to go online.
4. Google opens the search. Independently, X1 requests up to three English Wikipedia introductions on the same topic and asks the local model to draft notes. Check the new text file in **Downloads** and verify the links. It is a draft, and the links point to Wikipedia. If the request fails, Google may still open.

Use **Browser · Search** for Google alone. Use **Browser · Open** to start a browser without sending a query. A saved workflow stores the wording, including any browser you saved in the pattern. The topic field remains reusable. The ten starters in Chat include study, writing, coding and planning. Yuri adds five for Windows apps and cross-app tasks.

## Navigate a window

Open a regular browser window, bring your intended tab to the front and keep the window visible. In either Chat or Yuri, choose **Browser · Navigate** or send one of these requests.

| Say or type | Action |
| --- | --- |
| Scroll down / Scroll up | Page down / Page up |
| Go back / Go forward | Move through the current tab’s history |
| Next tab / Previous tab | Switch tabs in the chosen window |

When prompted, check the numbered window and approve a single action. You can also use **Share window** in Yuri. A tab or history change ends that sharing session. Scrolling can keep sharing active. Stop sharing with Ctrl+Alt+Y. Commands use Windows keyboard shortcuts. A focused text field, browser customizations or a web app can change how a shortcut behaves.

If the browser loses focus, the page title changes or a protected field is detected, X1 may stop. Bring the right window forward, check its current state, then retry only the unfinished action. Minimize unrelated windows if you have more than six open browser windows. Avoid private windows and pages containing personal data. Window detection cannot identify every sensitive page.

The older single-command workflow continues to work independently of a browser task. The study workflow does not read your Google results, scrape open tabs, sign into accounts or click through arbitrary websites. The separate [Yuri window controls](yuri.md) depend on the accessibility information exposed by each page.
