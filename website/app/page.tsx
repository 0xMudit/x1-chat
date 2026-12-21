import { PlatformHint } from "@/components/DownloadTools";
import DemoVideo from "@/components/DemoVideo";
import { ArrowDownToLine, ArrowUpRight, AudioLines, Plus, LockKeyhole, Images, WifiOff } from "lucide-react";
import { getLatestRelease, REPO } from "@/lib/release";

const features = [
  { icon: WifiOff, title: "Works without Wi-Fi", text: "Download the starter once. Write on the train or study on a flight, even without a signal." },
  { icon: Images, title: "Ask about a file", text: "Ask about a photo, a PDF or a text file. Open a project folder to review code and approve changes one file at a time." },
  { icon: LockKeyhole, title: "Keep your own history", text: "Search and pin conversations on your computer. Export any chat as Markdown or JSON whenever you want." },
];
const questions = [
  ["What’s new in Beta 17?", "Smaller updates for Windows. X1 checks the GPU, speech and browser files already installed on your PC and reuses matching files. Starting with Beta 17, the updater also shows download speed and estimated time remaining."],
  ["Can I switch chats during a reply?", "Yes. A reply keeps running when you switch chats. Other local replies wait their turn. Drag chats into categories and give each category its own instructions."],
  ["How do I try a plugin?", "Open Plugins, enable Microsoft Learn and type @Learn What is DNS? in chat. Review the destination and message before sending. Microsoft Learn, Cloudflare Docs and DeepWiki work without an API key. Other services may require an access token. Plugins use the internet."],
  ["Can I use my GPU?", "Automatic mode tries a compatible Vulkan GPU and checks that it can generate text. If the driver fails the test, X1 switches to CPU. Check the active processor in the model picker."],
  ["Do I need to download the model again?", "Beta 4 and later reuse your existing Qwen files. Leave X1 Chat online to receive the app update in the background. It checks GitHub at startup and every 30 minutes. Choose Restart to update when the download finishes."],
  ["How does Temporary chat work?", "Turn on Temporary chat to start a conversation outside your saved history. Leaving the chat clears its messages. Any files you export or changes you make in other apps stay in place."],
  ["Which browsers can I use?", "X1 Chat and Yuri support Firefox, Brave and Google Chrome on Windows. Choose Browser · Multi-step task in Workflows. Review up to 12 steps before X1 opens a separate browser window. Some sites block automation or need manual sign-in."],
  ["Can I continue a task by voice?", "Yes. After the first task, tell Yuri “Continue browser then summarize then save notes”. Confirm the save to put a text file in Downloads. Your task window closes after ten idle minutes. During a task, press Ctrl+Alt+Y to stop."],
  ["Can I customize a workflow?", "Open Workflows in Chat or Yuri. Pick a starter, edit the steps or wording, and save a named copy. Put braces around details you want to fill in each time, like {topic}."],
  ["How do I make study notes?", "Choose Research · Save notes and enter a topic. Choose Firefox, Brave or Chrome to open Google. X1 uses English Wikipedia introductions to draft a text file with source links in Downloads. This workflow needs internet access."],
  ["When does Yuri listen?", "You choose when to start. Hey Yuri listens locally for the phrase for up to 30 minutes. Wait for Listening before asking a question. Press Ctrl+Alt+Y to stop. Starting X1 at sign-in leaves the microphone off."],
  ["What do I need to install?", "One .exe on Windows 10 or 11 x64. Allow 3 GB of free disk space during setup. X1 can use a compatible GPU or run on your CPU. First launch needs internet for a 615 MiB download."],
  ["Is it free?", "Local chat is free and works without an account. Optional connected services can require credentials and charge for usage."],
  ["Does anything leave my computer?", "Prompts, images and replies are processed on your PC. Chat history is saved in a local SQLite file. X1 checks GitHub for updates and downloads models from Hugging Face. A web search or a task in a connected app can send information outside your PC."],
  ["Which model do I start with?", "On first launch X1 downloads Qwen3.5 0.8B Heretic Uncensored and its vision file. Larger text models are optional. It runs through llama.cpp. This small model can give inaccurate or explicit replies. Check important answers."],
  ["How do I send feedback?", "Open a GitHub issue with your Windows version and the steps to reproduce the problem. Remove private details from logs and screenshots first."],
];
export default async function Home() {
  const release = await getLatestRelease();
  return (
    <main className="launch">
      <section className="intro">
        <a className="release-note" href={release.releaseUrl}><i />Public beta · v{release.version}<ArrowUpRight size={14} /></a>
        <h1>Your AI. <em>Your PC.</em></h1>
        <p>Talk to Yuri, ask about a screenshot or write your next draft. X1 Chat runs on Windows, even when you’re offline.</p>
        <PlatformHint/>
        <div className="launch-actions">
          <a className="pill" href={release.downloadUrl}><ArrowDownToLine size={20}/> Download for Windows</a>
          <a href="/download" className="quiet-link">Installation guide <ArrowUpRight size={16}/></a>
        </div>
        <small>Windows 10 / 11 x64 &nbsp; · &nbsp; {release.sizeLabel} &nbsp; · &nbsp; 615 MiB on first launch</small>
      </section>
      <DemoVideo />
      <section id="yuri" className="voice-tour">
        <div>
          <div className="kicker">Meet Yuri</div>
          <h2>Just say <em>“Hey Yuri”.</em></h2>
          <p>Start a browser task in Chat, then ask Yuri to pick up where you left off. Review each interaction and save your notes with the page address.</p>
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
        <a className="pill" href={release.downloadUrl}><ArrowDownToLine size={19}/>Download for Windows</a>
      </section>
    </main>
  );
}
