import StudioPreview from "@/components/StudioPreview";
import PromptPreview from "@/components/PromptPreview";
import { PlatformHint } from "@/components/DownloadTools";
import Image from "next/image";
import DemoVideo from "@/components/DemoVideo";
import { ArrowDownToLine, ArrowUpRight, AudioLines, Plus, LockKeyhole, Images, WifiOff } from "lucide-react";
import { getLatestRelease, REPO } from "@/lib/release";

function Sunrise() {
  const id = 'windows-sunrise'
  return (
    <svg width="90" height="62" color="#ff925d" viewBox="0 0 132 90" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id+'-sun'} x2="0" y2="1">
          <stop stopColor="#ffe99d"/>
          <stop offset=".55" stopColor="#ffae58"/>
          <stop offset="1" stopColor="#ff6843"/>
        </linearGradient>
        <radialGradient id={id+'-dawn'}>
          <stop stopColor="#ff9c48" stopOpacity=".48"/>
          <stop offset="1" stopColor="#ff753e" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id+'-horizon'}>
          <stop stopColor="#c94438"/>
          <stop offset=".3" stopColor="#ff8250"/>
          <stop offset=".5" stopColor="#ffdc84"/>
          <stop offset=".7" stopColor="#ff8250"/>
          <stop offset="1" stopColor="#c94438"/>
        </linearGradient>
      </defs>
      <ellipse cx="66" cy="46" rx="60" ry="44" fill={'url(#'+id+'-dawn)'}/>
      <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M66 5v8 M42 11l4 7 M90 11l-4 7 M24 29l7 4 M108 29l-7 4"/>
        <path d="M54 12l1 3 M78 12l-1 3 M35 22l2 2 M97 22l-2 2" opacity=".55" strokeWidth="1.6"/>
      </g>
      <path d="M36 55a30 30 0 0 1 60 0Z" fill={'url(#'+id+'-sun)'}/>
      <path d="M9 54Q18 52 30 43T47 42L66 55 82 47Q93 38 99 42T123 55H9Z" fill="#ff9861"/>
      <path d="M6 56Q24 45 35 48T57 56H6ZM75 56Q89 54 99 47T119 48L128 56Z" fill="#de5540"/>
      <path d="M7 56H125M24 63H49M83 63H108M36 70H46M86 70H96" stroke={'url(#'+id+'-horizon)'} strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M47 60H84L76 63H56ZM54 66H78L73 69H59ZM60 73H72L67 76H63ZM63 80H69L66 82Z" fill={'url(#'+id+'-sun)'}/>
    </svg>
  )
}

const features = [
  { icon: WifiOff, title: "Works without Wi-Fi", text: "Download the starter once. Write on the train or study on a flight, even without a signal." },
  { icon: Images, title: "Ask about a file", text: "Ask about a photo or compare excerpts from up to eight documents. Search project files by meaning, test a JavaScript fix locally and review the diff before saving." },
  { icon: LockKeyhole, title: "Keep your own history", text: "Search drafts and conversations, archive old chats and restore them from the sidebar. Save a favorite prompt or export a chat as text, HTML, Markdown or JSON." },
];
const questions = [
  ["What’s new in Windows Beta 36?", "Studio retries interrupted reports when you reopen X1. Chat flags unfinished replies and keeps them out of the cache. Chat and reports calculate simple arithmetic locally, including decimals and fractions. On affected Radeon Vega 8 systems, X1 skips an incompatible driver at startup."],
  ["How does Yuri Live work?", "In Settings → Yuri, choose a wake phrase and enable follow-ups and interruptions. Say Wait during a spoken reply. Use headphones to reduce feedback. Follow-ups run locally."],
  ["Can I take a chat to Android?", "Studio → Sync exports a saved text conversation with optional memory notes and display preferences. Transfer the encrypted file and open it at /sync on Android. Bring an edited copy back to Studio. This is manual file transfer in the browser. Keep your passphrase safe."],
  ["How do I use slash commands?", "Type / at the beginning of a message to find Napolean, enabled plugins, built-in skills and your own skills. Use the arrow keys and Enter, Tab or a click to choose. Try /napolean Get Notepad and Calculator ready. If the local model suggests a plan, you can review it before anything runs."],
  ["What can Napolean access?", "On first launch choose files, apps or web searches, or skip all three. Change access in Settings → Yuri. Napolean checks file names and sizes locally. It asks before working across named windows or saving a report. Some Windows controls are unavailable. Shopping requests open results in your browser. You handle sign-in and payment."],
  ["Does project search upload my files?", "Project files stay on your PC. Enabling search by meaning downloads a separate 24 MiB MiniLM model from Hugging Face. Keyword search works without that download. The optional search model is separate from the chat model."],
  ["How do I dictate outside X1?", "Turn on system-wide dictation in Settings → Yuri. Put the cursor in an editable Windows field, press Ctrl+Alt+D and wait for Listening. Speak a short phrase. Press Ctrl+Alt+D again to insert it or Ctrl+Alt+Y to cancel. The preview expires after 15 seconds. Password fields, terminals and some apps are excluded."],
  ["Can I use a different AI provider?", "Local Qwen is the default. Select API above the message box or type /api. Enter the key in the connection form. Type /local to switch back. Check the provider, then choose Find models or enter a model ID. Pick from nine providers or use a custom HTTPS endpoint supporting Chat Completions, Messages or Responses. Your provider receives the current text, selected skill and up to five recent exchanges with that API model. Provider charges may apply. Replies can stream as they arrive. Commands includes local usage estimates and a monthly request limit. Estimates can differ from provider bills. Keys stay in memory by default. You can choose to save a connection with Windows encryption and remove it in Settings."],
  ["What can /cmd do?", "Type /cmd open to choose a Windows folder. Try /cmd dir to list files or /cmd type notes.txt to read a text file. X1 asks before creating a file or folder. Saved chats keep command output."],
  ["How do I control memory?", "On Windows, select Memory on the home screen or open Settings → Chat. Saved chats can remember preferences and up to eight recent questions. Turn on Separate project memories to keep preferences and suggestions within their category. You can review, edit or forget memories at any time. Anyone using the same Windows profile can see these details. Temporary chats skip memory."],
  ["What goes online when I search?", "You can review the provider and query before sending. Wikipedia receives topics and Google News receives news queries. For a research brief, type /research followed by a topic. The approved topic goes to Wikipedia, Crossref and Google News. For personal, non-commercial weather lookups, Open-Meteo receives the city and its coordinates. Automatic weather is optional. These searches do not send your full chat or local memory."],
  ["Can I switch chats during a reply?", "Yes. A reply keeps running when you switch chats. Other local replies wait their turn. Drag chats into categories and give each category its own instructions."],
  ["How do I try a plugin?", "Open Plugins, enable Microsoft Learn and type /learn What is DNS? in chat. You can remember approval for supported lookups in saved chats. To reset it, choose Ask every time in Settings → Connections. Microsoft Learn, Cloudflare Docs and DeepWiki work without an API key. Other services may require an access token. Plugins use the internet."],
  ["Can I use my GPU?", "Automatic mode tries a compatible Vulkan GPU and checks that it can generate text. If the driver fails the test, X1 switches to CPU. Check the active processor in the model picker."],
  ["Do I need to download the model again?", "Updating in place keeps downloaded models and chat history. On Android, install the APK over the previous public beta. Avoid uninstalling or clearing app data. On Windows Beta 4 and later, choose Restart to update."],
  ["How does Temporary chat work?", "Turn on Temporary chat to start a conversation outside your saved history. Leaving the chat clears its messages. Any files you export or changes you make in other apps stay in place."],
  ["Which browsers can I use?", "X1 Chat and Yuri support Firefox, Brave and Google Chrome on Windows. Choose Browser · Multi-step task in Workflows. Review up to 12 steps before X1 opens a separate browser window. Some sites block automation or need manual sign-in."],
  ["Can I continue a task by voice?", "Yes. After the first task, tell Yuri “Continue browser then summarize then save notes”. Confirm the save to put a text file in Downloads. Your task window closes after ten idle minutes. During a task, press Ctrl+Alt+Y to stop."],
  ["Can I customize a workflow?", "Open Workflows in Chat or Yuri. Pick a starter, edit the steps or wording, and save a named copy. Put braces around details you want to fill in each time, like {topic}."],
  ["How do I make study notes?", "Choose Research · Save notes and enter a topic. Choose Firefox, Brave or Chrome to open Google. X1 uses English Wikipedia introductions to draft a text file with source links in Downloads. This workflow needs internet access."],
  ["When does Yuri listen?", "Talk to Yuri starts listening when you click it. The optional Hey Yuri mode listens locally for the phrase for up to 30 minutes. Wait for Listening before asking a question. Press Ctrl+Alt+Y to stop. Starting X1 at sign-in leaves the microphone off."],
  ["What do I need to install?", "Choose the APK for 64-bit Android 7 or newer, or the installer for Windows 10 or 11 x64. Connect to Wi-Fi to download your first model. You can then chat offline."],
  ["Is it free?", "Local chat is free and works without an account. Optional connected services can require credentials and charge for usage."],
  ["Does anything leave my computer?", "Local chat runs on your PC. If you select an API model, text goes to that provider. Chat history is saved in a local SQLite file. X1 checks GitHub for updates and downloads models from Hugging Face. A web search or a task in a connected app can send information outside your PC."],
  ["Which model do I start with?", "On first launch X1 downloads Qwen3.5 0.8B Heretic Uncensored and its vision file. Larger text models are optional. It runs through llama.cpp. This small model can give inaccurate or explicit replies. Check important answers."],
  ["How do I send feedback?", "Open a GitHub issue with your Android or Windows version and the steps to reproduce the problem. Remove private details from logs and screenshots first."],
];
export default async function Home() {
  const release = await getLatestRelease();
  return (
    <main id="main-content" tabIndex={-1} className="launch">
      <section className="intro">
        <a className="release-note" href="#studio"><i />Windows Beta 36 is here<ArrowUpRight size={14} /></a>
        <h1>Your AI. <em>On device.</em></h1>
        <p>Chat offline on your PC or Android phone after one model download. On Windows, talk to Yuri, try 100 skills or bring your own API key and choose a model.</p>
        <PlatformHint/>
        <div className="launch-actions">
          <a className="pill" href="/download/android"><ArrowDownToLine size={20}/> Android APK</a>
          <a className="pill secondary-os" href={release.downloadUrl}><ArrowDownToLine size={20}/> Windows x64</a>
        </div>
        <a href="/download" className="quiet-link setup-guide">Installation guide &amp; checksums <ArrowUpRight size={16}/></a>
      </section>
      <DemoVideo />
      <StudioPreview />
      <section className="voice-tour" id="windows" aria-labelledby="windows-title">
        <div>
          <Sunrise />
          <div className="kicker">Windows · Beta 36</div>
          <h2 id="windows-title">Start with <em>/</em></h2>
          <p>Type <strong>/</strong> to browse commands, plugins and skills. Choose <strong>/napolean</strong> for Windows tasks. Review the plan and, if a window needs your attention, resume supported steps without repeating completed ones. <strong>Ctrl+Alt+Y</strong> stops a window task.</p>
          <a className="quiet-link" href={release.downloadUrl}><ArrowDownToLine size={17}/> Download for Windows · {release.sizeLabel}</a>
          <div><a className="quiet-link" href={REPO + "/blob/main/docs/code-signing.md"}>Code signing policy</a> · <a className="quiet-link" href={REPO + "/blob/main/docs/privacy.md"}>Windows privacy policy</a></div>
          <a className="quiet-link" href={"/changelog#v"+release.version}>Read the release notes <ArrowUpRight size={15}/></a>
        </div>
        <PromptPreview />
      </section>
      <aside className="join-strip">
        <div><div className="kicker">Open source · MIT</div>
          <h2>What would you teach <em>Yuri?</em></h2>
          <p>Pick a first issue, meet the people building X1 or share an idea on GitHub.</p>
        </div>
        <div><a href="/contributors">Start contributing →</a><a href="/roadmap">Explore the roadmap →</a><a href={REPO+"/discussions"}>Join Discussions ↗</a></div>
      </aside>
      <section className="phone-strip">
        <div>
          <div className="kicker">Android beta</div>
          <h2>Take X1 with you.</h2>
          <p>Scan with your Android camera or tap below on your phone. Your model and chat history stay on the device when you update.</p>
          <a className="quiet-link" href="/download/android"><ArrowDownToLine size={17}/> Download Android APK</a>
          <div><a className="quiet-link" href="/sync">Open encrypted chat companion <ArrowUpRight size={16}/></a></div>
        </div>
        <a href="/download/android"><Image src="/android-qr.png" width={172} height={172} alt="Scan to download X1 Chat for Android" unoptimized /></a>
      </section>
      <section id="yuri" className="voice-tour">
        <div>
          <div className="kicker">Meet Yuri</div>
          <h2>One click. <em>Start talking.</em></h2>
          <p>Choose Talk to Yuri and say “Find PDF files over ten megabytes in Documents.” If Yuri is unsure, review the words and correct them before pressing Enter. Type names and longer instructions directly for more precision. Say “stop Yuri” to finish.</p>
          <a className="quiet-link" href="#watch-yuri">Watch Yuri in 30 seconds ↑</a>
          <a className="quiet-link" href={REPO + "/blob/main/docs/beta32.md"}>Explore slash commands <ArrowUpRight size={16}/></a>
          <a className="quiet-link" href={REPO + "/blob/main/docs/browsers.md"}>Explore browser workflows <ArrowUpRight size={16}/></a>
        </div>
        <div className="voice-demo">
          <div className="signal" aria-hidden="true">{Array.from({length:41},(_,i)=><span key={i} style={{height:Math.round(7+Math.abs(Math.sin(i*0.72)*Math.cos((i-20)*0.084))*50), animationDelay:(i%9)*-0.22+'s'}}/>)}</div>
          <div className="voice-example"><AudioLines size={18}/> “Continue browser then summarize.”</div>
          <dl>{[['Ask Yuri','Ctrl + Shift + Y'],['Speak once','Ctrl + Alt + Space'],['Stop Yuri','Ctrl + Alt + Y']].map(([action,keys])=><div key={action}><dt>{action}</dt><dd><kbd>{keys}</kbd></dd></div>)}</dl>
        </div>
      </section>
      <section id="features" className="launch-block">
        <div className="kicker">On your device</div>
        <h2>Bring your work offline.</h2>
        <div className="launch-grid">{features.map(({icon: Icon, title, text}) =>
          <article key={title}><Icon size={25} strokeWidth={1.7}/><h3>{title}</h3><p>{text}</p></article>
        )}</div>
      </section>
      <section id="faq" className="launch-block questions">
        <div><div className="kicker">FAQ</div><h2>Before you install</h2>
          <a className="quiet-link" href={REPO + "/issues/new"}>Report a beta issue <ArrowUpRight size={16}/></a>
        </div>
        <div>{questions.map(([q,a]) => <details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p></details>)}</div>
      </section>
      <section className="launch-final">
        <h2>Ready to chat?</h2>
        <a className="pill" href="/download"><ArrowDownToLine size={19}/>Choose your download</a>
      </section>
    </main>
  );
}
