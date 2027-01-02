import { getReleases } from "@/lib/releases";
import { getLatestRelease, REPO } from "@/lib/release";
import { Calendar, Tag, Github } from "lucide-react";

export const metadata = {
  title: "Changelog", alternates: { canonical: "/changelog" },
  description: "Release notes and changelog for X1 Chat.",
};

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inline(s: string): string {
  // code spans
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  // bold
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // links
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, href) =>
    /^https:\/\/[^\s<>"']+$/i.test(href)
      ? '<a href="' + href + '" target="_blank" rel="noreferrer">' + text + '</a>'
      : text);
  return s;
}

function mdToHtml(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    // code block
    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        code.push(escapeHtml(lines[i]));
        i++;
      }
      i++;
      out.push(`<pre class="code-block"><code>${code.join("\n")}</code></pre>`);
      continue;
    }
    if (line.startsWith("### ")) {
      out.push(`<h4>${inline(escapeHtml(line.slice(4)))}</h4>`);
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      out.push(`<h3>${inline(escapeHtml(line.slice(3)))}</h3>`);
      i++;
      continue;
    }
    if (line.startsWith("# ")) {
      out.push(`<h2>${inline(escapeHtml(line.slice(2)))}</h2>`);
      i++;
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*] /.test(lines[i])) {
        items.push(`<li>${inline(escapeHtml(lines[i].slice(2)))}</li>`);
        i++;
      }
      out.push(`<ul class="check-list">${items.join("")}</ul>`);
      continue;
    }
    if (line.trim() === "") {
      i++;
      continue;
    }
    // paragraph
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].startsWith("#") &&
      !/^[-*] /.test(lines[i]) &&
      !lines[i].trim().startsWith("```")
    ) {
      para.push(lines[i]);
      i++;
    }
    out.push(`<p>${inline(escapeHtml(para.join(" ")))}</p>`);
  }
  return out.join("\n");
}

export default async function ChangelogPage() {
  const [releases, beta] = await Promise.all([getReleases(), getLatestRelease()]);
  if (!releases.some(item => item.tag_name === "v" + beta.version)) {
    releases.unshift({ tag_name: "v" + beta.version, name: "Windows public beta", published_at: "",
      body: beta.version === "2.0.2-beta.37"
        ? "Refined adds a split workspace, four themes, searchable settings, a resizable sidebar, bookmarks and a conversation outline. Upgrading from Beta 36 reuses intact models."
        : beta.version === "2.0.2-beta.36"
        ? "Studio retries interrupted reports when you reopen X1. Chat flags incomplete replies, saves quick edits in order and answers simple questions about labeled values in your message. Try 0.1 plus 0.2 or simplify 12/8. Beta 35 can reuse its installed models."
        : beta.version === "2.0.2-beta.35"
        ? "Knowledge quotes matching source text. Chat and reports calculate simple integer arithmetic directly. X1 skips a Radeon Vega 8 driver that can crash at startup. Updating from Beta 34 reuses existing models."
        : beta.version === "2.0.2-beta.34"
        ? "X1 Studio for Windows adds artifact previews, private document search, scheduled local reports, research PDFs and encrypted Android browser transfers. Try selected text with Ctrl+Shift+J, review a Napolean checkpoint or customize Yuri Live. Beta 33 can reuse its local models."
        : beta.version === "2.0.2-beta.33"
        ? "Windows shows consistent version details for X1 Chat, the launcher and Yuri helpers. Open Beta 32 online to get the verified update and reuse your installed models. Beta 33 has a signed update manifest and no Windows publisher signature."
        : beta.version === "2.0.2-beta.32"
        ? "Type / to choose Napolean, enabled plugins, skills or chat commands. Try /napolean Find PDFs over 10 MB in Documents. Napolean can propose a local plan for you to review. Beta 31 can reuse its installed models."
        : beta.version === "2.0.2-beta.31"
        ? "Napolean finds large files, exports reports and works across named windows after you approve access. Switch between Local and API above the prompt. Beta 30 can reuse its installed models."
        : beta.version === "2.0.2-beta.30"
        ? "Enable optional local semantic search in Code, check JavaScript or JSON syntax and verify a JavaScript fix against an example. Test your microphone and enable Ctrl+Alt+D for Windows dictation in Settings → Yuri. Beta 29 updates in place and reuses existing chat models."
        : beta.version === "2.0.2-beta.29"
        ? "Arrange replies beside a chat, recover conversations from Trash, and separate local memories by category. Chart a table or export it to Excel. Review edits across project files. Yuri can compare browser tabs, draft dictated text and answer a queue of local questions. Beta 28 can update in place and reuse intact models."
        : beta.version === "2.0.2-beta.28"
        ? "A new sunrise window shows startup progress. X1 keeps your workspace open if the local engine stops. Backups preserve branches and optionally include instructions. Stop Yuri to cancel pending requests. Choose Beta or Stable under Settings → Updates. Beta 27 can upgrade in place and reuse both model files."
        : beta.version === "2.0.2-beta.27"
        ? "Share usage statistics in Settings → Privacy if you want to help improve X1. Sharing is off by default. Reports exclude messages, files, audio and API keys. Beta 26 can update in place and retain both model files."
        : beta.version === "2.0.2-beta.26"
        ? "Write a draft while X1 opens. Long chats render in smaller groups, and a separate API chat can answer while the local model is busy. On PCs with up to 8 GB of RAM, automatic idle release is the default unless you saved a preference. Yuri can prepare for English follow-ups. Beta 25 can update in the background and keep both model files."
        : beta.version === "2.0.2-beta.25"
        ? "Windows Beta 25 adds X1 Quick, saved chat tabs, automatic selection among installed local models and local spreadsheet analysis. Export Canvas to Word or PowerPoint. Choose read-only windows for Yuri, extract text from approved snapshots and save eligible steps to review after restarting. Beta 24 can update in the background and reuse both local model files."
        : beta.version === "2.0.2-beta.24"
        ? "Windows Beta 24 adds model comparison, API usage estimates, monthly request limits, a conversation tree and reminders. Compare excerpts from up to eight documents or ask a question about a locally indexed folder. Export a Canvas draft to RTF. Yuri checks for visible changes after clicks and can listen for an optional local follow-up. Existing installations keep downloaded models."
        : beta.version === "2.0.2-beta.23"
        ? "Windows Beta 23 brings a sunrise to new chats. Press Ctrl+K for dictation, saved prompts, Canvas and exports. Compare up to four documents locally or use /research for a brief with source links. API replies can stream, and saving keys with Windows encryption is optional. Yuri shows live progress and can resume eligible tasks after review. Existing installations reuse downloaded models."
        : beta.version === "2.0.2-beta.22"
        ? "Windows Beta 22 adds in-chat prompt history with ↑ and ↓, nine provider presets, a searchable model list and custom HTTPS endpoints. Local Qwen is the default. The startup window shows the running version, and a small origami bird greets you in new chats. Existing installations keep downloaded models."
        : beta.version === "2.0.2-beta.21"
        ? "Windows Beta 21 adds 100 skills, a custom skill editor, one-click Yuri and optional text APIs. Use /cmd open for local folder tasks. Review learned suggestions in Settings → Chat and plugin approvals in Settings → Connections. Existing installs keep downloaded models."
        : beta.version === "2.0.2-beta.20"
        ? "Windows Beta 20 adds local prompt suggestions, persistent sidebar search and redesigned dialogs. Press Tab to complete a draft or Ctrl+F to find a chat. Existing installations keep downloaded models."
        : beta.version === "2.0.2-beta.19"
        ? "Windows Beta 19 adds editable local memory and optional searches for reference articles, news and city forecasts. Temporary chats skip memory. The simpler home screen keeps a fixed greeting. An in-place upgrade keeps your downloaded models."
        : beta.version === "2.0.2-beta.18"
        ? "Windows Beta 18 adds a Rust startup window, parallel model verification and server preparation, UTF-16 text support and file sizes in attachment previews."
        : beta.version === "2.0.2-beta.17"
        ? "Windows updates reuse matching GPU, speech and browser files. Future downloads show their speed and estimated time remaining. If required files have changed, X1 can download the app-only update and keep the existing model."
        : beta.version === "2.0.2-beta.16"
        ? "Enable plugins in the sidebar and type @ to choose one in chat. Review each external request before it runs. Drag chats between categories and give each category instructions. Switch chats while a reply finishes, queue another reply or use the down arrow to return to the latest message."
        : beta.version === "2.0.2-beta.15"
        ? "Choose a model in the message box, test GPU or CPU speed, organize chats in categories and connect tools. The first launch downloads 615 MiB for the starter model and vision file. Existing installations reuse both. Try experimental Hindi voice input and pause Yuri between app steps."
        : beta.version === "2.0.2-beta.14"
        ? "A smaller sunset and compact quick starts leave more room for your messages. Talk to Yuri directly from the message box. Open the menu beside Settings for appearance and updates. Existing beta installs reuse both Qwen files."
        : beta.version === "2.0.2-beta.13"
        ? "Start with eight editable prompts on the sunset home screen. Attach documents or pictures and talk to Yuri from the message box. Turn on Temporary chat to keep a conversation out of saved history. Find Workspace, Code and Workflows in the sidebar."
        : beta.version === "2.0.2-beta.12"
        ? "Run multi-step tasks in Firefox, Brave and Chrome with Chat or Yuri. Review a plan, use a temporary profile, fill fields, follow links and save visible page text or summaries. Continue by voice within ten minutes."
        : beta.version === "2.0.2-beta.11"
        ? "Choose Firefox, Brave or Chrome for X1 Chat and Yuri. Approve a window to scroll, move through history or switch tabs. Save your preferred browser in a search workflow. Matching Beta 10 installations reuse the local speech files and Qwen model."
        : "Open the release on GitHub for the full notes. Windows updates reuse the local model.",
      html_url: beta.releaseUrl });
  }
  return (
    <main id="main-content" tabIndex={-1}>
      <section className="section" style={{ paddingTop: 48 }}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Changelog</span>
            <h2>Release notes</h2>
            <p>
              What shipped in each version of X1 Chat. New releases appear here
              automatically.{" "}
              <a className="text-link" href={REPO + "/blob/main/docs/code-signing.md"}>Code signing policy</a>
            </p>
          </div>

          {releases.length === 0 ? (
            <p style={{ textAlign: "center", color: "var(--muted)" }}>
              No releases found.{" "}
              <a className="text-link" href={`${REPO}/releases`} target="_blank" rel="noreferrer">
                View on GitHub <Github size={14} aria-hidden="true" />
              </a>
            </p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 32, maxWidth: 860, margin: "0 auto" }}>
              {releases.map((r) => {
                const date = r.published_at
                  ? new Date(r.published_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "";
                return (
                  <article
                    key={r.tag_name}
                    id={r.tag_name}
                    style={{
                      scrollMarginTop: 96,
                      background: "var(--soft)",
                      border: "1px solid var(--line)",
                      borderRadius: 20,
                      padding: "clamp(16px, 5vw, 32px)",
                      overflowWrap: "anywhere",
                      boxShadow: "var(--shadow-sm)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                        marginBottom: 16,
                      }}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--paper)",
                          background: "var(--blue)",
                          padding: "4px 10px",
                          borderRadius: 999,
                        }}
                      >
                        <Tag size={12} aria-hidden="true" />
                        <a href={"#" + r.tag_name} style={{color:"inherit"}} aria-label={"Link to release " + r.tag_name}>{r.tag_name}</a>
                      </span>
                      {date && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            fontSize: 13,
                            color: "var(--muted)",
                          }}
                        >
                          <Calendar size={13} aria-hidden="true" />
                          {date}
                        </span>
                      )}
                      <a
                        className="text-link"
                        href={r.html_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ marginLeft: "auto" }}
                      >
                        View on GitHub <Github size={14} aria-hidden="true" />
                      </a>
                    </div>
                    <div
                      className="changelog-body"
                      // eslint-disable-next-line react/no-danger
                      dangerouslySetInnerHTML={{
                        __html: r.body ? mdToHtml(r.body) : "<p>No release notes.</p>",
                      }}
                    />
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
