import { PlatformHint } from "@/components/DownloadTools";
import Image from "next/image";
import DemoVideo from "@/components/DemoVideo";
import { ArrowDownToLine, ArrowUpRight, AudioLines, Plus, LockKeyhole, Images, WifiOff } from "lucide-react";
import { getLatestRelease, REPO } from "@/lib/release";

const features = [
  { icon: WifiOff, title: "Works without Wi-Fi", text: "Download the starter once. Write on the train or study on a flight, even without a signal." },
  { icon: Images, title: "Ask about a file", text: "Ask about a photo, a PDF or a text file. Open a project folder to review code and approve changes one file at a time." },
  { icon: LockKeyhole, title: "Keep your own history", text: "Search and pin conversations on your computer. Export any chat as Markdown or JSON whenever you want." },
];
const questions = [
  ["What’s new in Windows Beta 19?", "Open a simpler workspace, review what X1 remembers across chats, and look up weather, topics or headlines. The update keeps your existing model files."],
  ["How do I control memory?", "On Windows, select Memory on the home screen or open Settings → Chat. Saved chats can remember preferences and up to eight recent questions. Review, correct, pause or clear them at any time. Anyone using the same Windows profile can see these details. Temporary chats skip memory."],
  ["What goes online when I search?", "You can review the provider and query before sending. Wikipedia receives topics and Google News receives news queries. For personal, non-commercial weather lookups, Open-Meteo receives the city and its coordinates. Automatic weather is optional. These searches do not send your full chat or local memory."],
  ["Can I switch chats during a reply?", "Yes. A reply keeps running when you switch chats. Other local replies wait their turn. Drag chats into categories and give each category its own instructions."],
  ["How do I try a plugin?", "Open Plugins, enable Microsoft Learn and type @Learn What is DNS? in chat. Review the destination and message before sending. Microsoft Learn, Cloudflare Docs and DeepWiki work without an API key. Other services may require an access token. Plugins use the internet."],
  ["Can I use my GPU?", "Automatic mode tries a compatible Vulkan GPU and checks that it can generate text. If the driver fails the test, X1 switches to CPU. Check the active processor in the model picker."],
  ["Do I need to download the model again?", "Updating in place keeps downloaded models and chat history. On Android, install the APK over the previous public beta. Avoid uninstalling or clearing app data. On Windows Beta 4 and later, choose Restart to update."],
  ["How does Temporary chat work?", "Turn on Temporary chat to start a conversation outside your saved history. Leaving the chat clears its messages. Any files you export or changes you make in other apps stay in place."],
  ["Which browsers can I use?", "X1 Chat and Yuri support Firefox, Brave and Google Chrome on Windows. Choose Browser · Multi-step task in Workflows. Review up to 12 steps before X1 opens a separate browser window. Some sites block automation or need manual sign-in."],
  ["Can I continue a task by voice?", "Yes. After the first task, tell Yuri “Continue browser then summarize then save notes”. Confirm the save to put a text file in Downloads. Your task window closes after ten idle minutes. During a task, press Ctrl+Alt+Y to stop."],
  ["Can I customize a workflow?", "Open Workflows in Chat or Yuri. Pick a starter, edit the steps or wording, and save a named copy. Put braces around details you want to fill in each time, like {topic}."],
  ["How do I make study notes?", "Choose Research · Save notes and enter a topic. Choose Firefox, Brave or Chrome to open Google. X1 uses English Wikipedia introductions to draft a text file with source links in Downloads. This workflow needs internet access."],
  ["When does Yuri listen?", "You choose when to start. Hey Yuri listens locally for the phrase for up to 30 minutes. Wait for Listening before asking a question. Press Ctrl+Alt+Y to stop. Starting X1 at sign-in leaves the microphone off."],
  ["What do I need to install?", "Choose the APK for 64-bit Android 7 or newer, or the installer for Windows 10 or 11 x64. Connect to Wi-Fi to download your first model. You can then chat offline."],
  ["Is it free?", "Local chat is free and works without an account. Optional connected services can require credentials and charge for usage."],
  ["Does anything leave my computer?", "Prompts, images and replies are processed on your PC. Chat history is saved in a local SQLite file. X1 checks GitHub for updates and downloads models from Hugging Face. A web search or a task in a connected app can send information outside your PC."],
  ["Which model do I start with?", "On first launch X1 downloads Qwen3.5 0.8B Heretic Uncensored and its vision file. Larger text models are optional. It runs through llama.cpp. This small model can give inaccurate or explicit replies. Check important answers."],
  ["How do I send feedback?", "Open a GitHub issue with your Android or Windows version and the steps to reproduce the problem. Remove private details from logs and screenshots first."],
];
export default async function Home() {
  const release = await getLatestRelease();
  return (
    <main className="launch">
      <section className="intro">
        <a className="release-note" href="#windows"><i />Windows Beta 19 is here<ArrowUpRight size={14} /></a>
        <h1>Your AI. <em>On device.</em></h1>
        <p>Chat offline on your PC or Android phone after one model download. On Windows, X1 can remember your preferences and look things up when you ask.</p>
        <PlatformHint/>
        <div className="launch-actions">
          <a className="pill" href="/download/android"><ArrowDownToLine size={20}/> Android APK</a>
          <a className="pill secondary-os" href={release.downloadUrl}><ArrowDownToLine size={20}/> Windows x64</a>
        </div>
        <a href="/download" className="quiet-link setup-guide">Installation guide &amp; checksums <ArrowUpRight size={16}/></a>
      </section>
      <DemoVideo />
      <section className="voice-tour" id="windows" aria-labelledby="windows-title">
        <div>
          <div className="kicker">Windows · Beta 19</div>
          <h2 id="windows-title">Pick up where <em>you left off.</em></h2>
          <p>Tell X1 how you like to work. Your preferences stay in your Windows profile. Use Memory to review or clear them, or choose Temporary chat to skip them.</p>
          <a className="quiet-link" href={release.downloadUrl}><ArrowDownToLine size={17}/> Download for Windows · {release.sizeLabel}</a>
          <a className="quiet-link" href={"/changelog#v"+release.version}>Read the release notes <ArrowUpRight size={15}/></a>
        </div>
        <div className="windows-examples">
          <h3>Try these in chat</h3>
          <dl>
            <div><dt>Remember a preference</dt><dd>“I prefer short answers.”</dd></div>
            <div><dt>Review local memory</dt><dd>“What do you remember about me?”</dd></div>
            <div><dt>Check the forecast</dt><dd>“What’s the weather in Jabalpur today?”</dd></div>
          </dl>
          <p>Search shows the provider and query before sharing. Weather requires internet access.</p>
        </div>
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
        </div>
        <a href="/download/android"><Image src="/android-qr.png" width={172} height={172} alt="Scan to download X1 Chat for Android" unoptimized /></a>
      </section>
      <section id="yuri" className="voice-tour">
        <div>
          <div className="kicker">Meet Yuri</div>
          <h2>Just say <em>“Hey Yuri”.</em></h2>
          <p>On Windows, enable Hey Yuri, say the wake phrase and wait for Listening. Try “Switch to light mode.” For tasks across apps, choose the windows you trust first.</p>
          <a className="quiet-link" href="#watch-yuri">Watch Yuri in 30 seconds ↑</a>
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
