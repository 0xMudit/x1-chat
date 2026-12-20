import { Checksum, PlatformHint } from "@/components/DownloadTools";
import Image from "next/image";
import { ArrowDownToLine, ArrowUpRight } from "lucide-react";
import { getLatestRelease, REPO } from "@/lib/release";

export const metadata = { title: "Download for Windows", alternates: { canonical: "/download" }, description: "Get the X1 Chat Windows x64 beta and download the starter model on first launch." };

export default async function DownloadPage() {
  const release = await getLatestRelease();
  return (
    <main className="launch download-launch">
      <section className="download-hero">
        <div className="valley-print" />
        <div className="download-copy">
          <Image src="/logo.svg" alt="" width={70} height={70} unoptimized />
          <h1>Download X1 Chat</h1>
          <p>One Windows installer. First launch downloads 615 MiB for local chat and images.</p>
          <PlatformHint/>
          <a className="pill" href={release.downloadUrl}><ArrowDownToLine size={20}/>Download for Windows</a>
          <small>Windows 10 / 11 x64 &nbsp; · &nbsp; {release.sizeLabel} &nbsp; · &nbsp; v{release.version}</small>
          <a className="quiet-link" href={"/changelog#v" + release.version}>Release notes <ArrowUpRight size={15} /></a>
        </div>
      </section>
      <section className="upgrade-beta" aria-labelledby="existing-install">
        <div>
          <h2 id="existing-install">Already using X1 Chat?</h2>
          <p>Beta 4 and later download updates in the background and keep your Qwen model. Leave the app running while online, then choose <strong>Restart to update</strong> or quit X1 Chat from the tray.</p>
          <p>In Beta 14 or later, open the three dots beside Settings and choose <strong>Check for updates</strong> to check immediately.</p>
          <p>On Beta 3, close X1 Chat and run this one-time upgrade. It keeps your local model and chats. If the model is missing, use the full installer above.</p>
        </div>
        <div>
          <a className="pill" href={release.updateUrl}><ArrowDownToLine size={18}/> Upgrade Beta 3</a>
          <small>{(release.update.bytes / 1048576).toFixed(1)} MiB · Existing installations only</small>
          <details><summary>Upgrade SHA-256</summary><Checksum value={release.update.sha256} kind="upgrade"/></details>
        </div>
      </section>
      <section className="installation">
        <div>
          <h2>Start in minutes</h2>
          <ol>
            <li>Allow 3 GB of free disk space for setup.</li>
            <li>Verify the file and open the .exe. Stay online for the first launch. X1 verifies the starter files and resumes unfinished downloads when you reopen it.</li>
            <li>X1 Chat opens automatically. Pick a model in the message box or keep 0.8B for text and pictures. Larger models download only when selected. Select Talk to Yuri or press Ctrl+Shift+Y to open the voice panel.</li>
            <li>To run a web task, install Firefox, Brave or Chrome. Choose Workflows → Browser · Multi-step task and review the plan. Offline chat works without a browser.</li>
          </ol>
          <p>This beta uses Qwen3.5 0.8B Heretic Uncensored. It can generate inaccurate or explicit replies.</p>
          <a href={REPO + "/issues/new"} className="quiet-link">Send beta feedback <ArrowUpRight size={15} /></a>
        </div>
        <div className="verify-file">
          <h3>Verify your installer</h3>
          <p>Windows may show an unknown publisher warning. Compare the full installer with this SHA-256 before opening it.</p>
          <Checksum value={release.sha256} kind="installer"/>
          <details><summary>How to check in PowerShell</summary>
            <p>Open PowerShell in the download folder and run</p><code>Get-FileHash .\{release.filename} -Algorithm SHA256</code>
          </details>
        </div>
      </section>
    </main>
  );
}
