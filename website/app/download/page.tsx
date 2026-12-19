import Image from "next/image";
import { ArrowDownToLine, ArrowUpRight } from "lucide-react";
import { getLatestRelease, REPO } from "@/lib/release";

export const metadata = { title: "Download for Windows", alternates: { canonical: "/download" }, description: "Get the X1 Chat Windows x64 beta with the model included, check its SHA-256 hash and start chatting offline." };

export default async function DownloadPage() {
  const release = await getLatestRelease();
  return (
    <main className="launch download-launch">
      <section className="download-hero">
        <div className="valley-print" />
        <div className="download-copy">
          <Image src="/logo.svg" alt="" width={70} height={70} unoptimized />
          <h1>Download X1 Chat</h1>
          <p>One installer includes the app, Qwen3.5 and image support.</p>
          <a className="pill" href={release.downloadUrl}><ArrowDownToLine size={20}/>Download for Windows</a>
          <small>Windows 10 / 11 x64 &nbsp; · &nbsp; {release.sizeLabel} &nbsp; · &nbsp; v{release.version}</small>
          <a className="quiet-link" href={release.releaseUrl}>Release notes <ArrowUpRight size={15} /></a>
        </div>
      </section>
      <section className="installation">
        <div>
          <h2>Start in minutes</h2>
          <ol>
            <li>Allow 3 GB of free disk space for setup.</li>
            <li>Verify the file and open the .exe. Installation works offline.</li>
            <li>X1 Chat opens automatically. Type a question or attach a picture once the model loads.</li>
          </ol>
          <p>This beta uses Qwen3.5 0.8B Heretic Uncensored. It can generate inaccurate or explicit replies.</p>
          <a href={REPO + "/issues/new"} className="quiet-link">Send beta feedback <ArrowUpRight size={15} /></a>
        </div>
        <div className="verify-file">
          <h3>Verify your installer</h3>
          <p>This beta is unsigned. Windows may show a SmartScreen warning. Only open the file if its SHA-256 matches.</p>
          <code>{release.sha256}</code>
          <details><summary>How to check in PowerShell</summary>
            <p>Open PowerShell in the download folder and run</p><code>Get-FileHash .\{release.filename} -Algorithm SHA256</code>
          </details>
        </div>
      </section>
    </main>
  );
}
