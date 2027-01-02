import { Checksum, PlatformHint } from "@/components/DownloadTools";
import Image from "next/image";
import { ArrowDownToLine, ArrowUpRight } from "lucide-react";
import { getLatestRelease, getLatestStable, REPO } from "@/lib/release";
import { getAndroid, androidUrl } from "@/lib/android";

export const revalidate = 300;
export const metadata = { title: "Download for Android and Windows", alternates: { canonical: "/download" }, description: "Download the Android APK or Windows installer and set up local AI chat." };

export default async function DownloadPage() {
  const [release, android, stable] = await Promise.all([getLatestRelease(), getAndroid(), getLatestStable()]);
  return (
    <main id="main-content" tabIndex={-1} className="launch download-launch">
      <section className="download-hero">
        <div className="valley-print" />
        <div className="download-copy">
          <Image src="/logo.svg" alt="" width={70} height={70} unoptimized />
          <h1>Download X1 Chat</h1>
          <p>Choose your device. Download your first model in the app.</p>
          <div><a className="quiet-link" href={REPO + "/blob/main/docs/code-signing.md"}>Code signing policy</a> · <a className="quiet-link" href={REPO + "/blob/main/docs/privacy.md"}>Windows privacy policy</a></div>
          <PlatformHint/>
        </div>
        <div className="device-pair">
          <article id="android">
            <h2>Android</h2>
            <small>Android 7+ · 64-bit · v{android.version}</small>
            <a className="pill" href={androidUrl(android)}><ArrowDownToLine size={18}/>Download APK · {(android.bytes/1048576).toFixed(1)} MiB</a>
            <figure>
              <a href="/download/android"><Image src="/android-qr.png" alt="QR code for the latest Android beta APK" width={155} height={155} unoptimized /></a>
              <figcaption>Scan with your Android camera to download.</figcaption>
            </figure>
            <details><summary>APK SHA-256</summary><Checksum value={android.sha256} kind="APK"/></details>
            <a className="quiet-link" href={REPO + "/releases/tag/" + android.tag}>Android release notes <ArrowUpRight size={15} /></a>
          </article>
          <article>
            <h2>Windows</h2>
            <small>Windows 10 / 11 x64 · v{release.version}</small>
            <a className="pill secondary-os" href={release.downloadUrl}><ArrowDownToLine size={18}/>Download beta .exe · {release.sizeLabel}</a>
            <p>New installation? Stay online for the first launch to get the 615 MiB starter model and vision files. Existing users can update inside X1.</p>
            <a className="quiet-link" href={"/changelog#v" + release.version}>Windows release notes <ArrowUpRight size={15} /></a>
          </article>
        </div>
      </section>
      <section className="android-guide">
        <h2>Set up on Android</h2>
        <p>Open the APK in Downloads. If Android asks, allow installation from your browser or file manager. Launch X1 Chat and choose <strong>Set up</strong> on Wi-Fi to download a model.</p>
        {android.version === "0.5.1" ? (
          <p>Beta 1 needs a manual update. When the next APK is available, install it over this version. Uninstalling first deletes local chats and models.</p>
        ) : <>
        <p>Already on public Beta 1? Install Beta 2 over it once. Keep X1 installed to preserve local chats and models.</p>
        <p>From Beta 2, X1 checks for updates on unmetered networks and downloads only the app. On Android 12 or newer, turn on <strong>Install in the background</strong> in X1 Settings and allow X1 Chat to install updates. If Android needs confirmation, tap <strong>Install update</strong>.</p>
        <p>Usage statistics are off by default. To participate, turn on <strong>Share usage statistics</strong> in Settings. Reports exclude messages, files and recordings.</p>
        </>}
      </section>
      <section className="upgrade-beta" aria-labelledby="existing-install">
        <div>
          <h2 id="existing-install">Updating on Windows</h2>
          <p>Find <strong>Studio</strong> in the sidebar under Tools. Choose Sync to transfer one saved conversation to the <a className="quiet-link" href="/sync">Android browser companion</a>. Your APK stays on its own update channel.</p>
          <p><strong>Refined</strong> brings four themes and a split workspace. Try Ctrl+K to pin a command, or open Settings to adjust your reading width.</p>
          <p><strong>Coming from Beta 36?</strong> Open X1 Chat while online. It checks GitHub automatically and downloads a small patch when your files match. If they differ, X1 downloads the app-only update. Both paths reuse intact models. Choose <strong>Restart to update</strong> or quit normally once the download finishes.</p>
          <p>Using Radeon Vega 8 with driver 27.20.11044.5003? X1 skips this driver to avoid a startup crash. It can run on CPU and checks again after a driver update and restart.</p>
          <p>In Settings → Updates, choose <strong>Beta</strong> for early builds or <strong>Stable</strong> to wait for a newer final version. Switching channels keeps your installed version until a newer one is available.</p>
          {stable ? <>
            <a className="quiet-link" href={stable.downloadUrl}>Download stable v{stable.version} · {stable.sizeLabel} <ArrowDownToLine size={16}/></a>
            <details><summary>Stable installer SHA-256</summary><Checksum value={stable.sha256} kind="installer"/></details>
          </> : <p>No verified stable Windows download is available here yet.</p>}
          <p><a className="quiet-link" href={REPO + "/blob/main/docs/beta32.md"}>Slash command guide <ArrowUpRight size={15}/></a> Type / to choose a skill or plugin. Try /napolean to work with files and apps.</p>
          <p>Before a repair, choose <strong>Back up</strong> in Workspace and keep the file private. <a href={REPO + "/blob/main/docs/beta28.md"}>Read the backup and recovery guide</a>.</p>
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
          <h2>Windows setup</h2>
          <ol>
            <li>Allow 3 GB of free disk space for setup.</li>
            <li>Verify the file and open the .exe. Stay online for the first launch. X1 verifies the starter files and resumes unfinished downloads when you reopen it.</li>
            <li>X1 Chat opens automatically. Pick a model in the message box or keep 0.8B for text and pictures. Larger models download only when selected. Select Talk to Yuri to start listening. Press Ctrl+Alt+Y to stop a session.</li>
            <li>To run a web task, install Firefox, Brave or Chrome. Choose Workflows → Browser · Multi-step task and review the plan. Offline chat works without a browser.</li>
          </ol>
          <p>This beta uses Qwen3.5 0.8B Heretic Uncensored. It can generate inaccurate or explicit replies.</p>
          <a href={REPO + "/issues/new"} className="quiet-link">Send beta feedback <ArrowUpRight size={15} /></a>
        </div>
        <div className="verify-file">
          <h3>Verify your installer</h3>
          <p>Beta 37 has no Windows publisher signature. Windows may show “Unknown publisher”. Check that the SHA-256 below matches your download before opening it. X1 verifies the signed update manifest automatically.</p>
          <Checksum value={release.sha256} kind="installer"/>
          <details><summary>How to check in PowerShell</summary>
            <p>Open PowerShell in the download folder and run</p><code>Get-FileHash .\{release.filename} -Algorithm SHA256</code>
          </details>
        </div>
      </section>
    </main>
  );
}
