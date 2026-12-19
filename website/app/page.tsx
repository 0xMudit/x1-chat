import Image from "next/image";
import { ArrowDownToLine, ArrowUpRight, Plus, LockKeyhole, Images, WifiOff } from "lucide-react";
import { getLatestRelease, REPO } from "@/lib/release";

const features = [
  { icon: WifiOff, title: "Works without Wi-Fi", text: "Take a draft on the train or study on a flight. The model and its engine come inside the Windows installer." },
  { icon: Images, title: "Ask about an image", text: "Drop a photo, diagram or screenshot into the chat. Ask for a description or help making sense of a detail." },
  { icon: LockKeyhole, title: "Keep your own history", text: "Search and pin conversations on your computer. Export any chat as Markdown or JSON whenever you want." },
];
const questions = [
  ["What do I need to install?", "One .exe on Windows 10 or 11 x64. Allow 3 GB of free disk space during setup. The model runs on your CPU, so you can use it without a dedicated graphics card."],
  ["Is it free?", "Yes. The public beta is free and requires no account, subscription or API key."],
  ["Does anything leave my computer?", "Prompts, images and replies are processed on your PC. Chat history is saved in a local SQLite file. The app checks GitHub for updates when connected."],
  ["Which model is included?", "The installer includes Qwen3.5 0.8B Heretic Uncensored with a vision projector. It runs through llama.cpp. This small model can give inaccurate or explicit replies. Check important answers."],
  ["How do I send feedback?", "Open a GitHub issue with your Windows version and the steps to reproduce the problem. Remove private details from logs and screenshots first."],
];
export default async function Home() {
  const release = await getLatestRelease();
  return (
    <main className="launch">
      <section className="intro">
        <a className="release-note" href={release.releaseUrl}><i />Public beta · v{release.version}<ArrowUpRight size={14} /></a>
        <h1>Private AI, <em>on your PC.</em></h1>
        <p>Chat with text and images, even offline. X1 Chat includes the AI model and keeps your conversations on your computer.</p>
        <div className="launch-actions">
          <a className="pill" href={release.downloadUrl}><ArrowDownToLine size={20}/> Download for Windows</a>
          <a href="/download" className="quiet-link">Installation guide <ArrowUpRight size={16}/></a>
        </div>
        <small>Windows 10 / 11 x64 &nbsp; · &nbsp; {release.sizeLabel} &nbsp; · &nbsp; Free beta</small>
      </section>
      <figure className="product-shot">
        <Image src="/screenshot.png" alt="X1 Chat in dark mode with four conversation starters, a message box and searchable local history" width={1280} height={820} unoptimized priority />
      </figure>
      <section id="features" className="launch-block">
        <div className="kicker">On your device</div>
        <h2>A chat you can take anywhere.</h2>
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
