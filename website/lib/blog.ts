export type Category = "Product" | "Engineering" | "Guide" | "Showcase";

export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "quote"; text: string; cite?: string }
  | { type: "callout"; title: string; text: string }
  | { type: "code"; label?: string; code: string }
  | { type: "cta"; label: string; href: string };

export type Post = {
  slug: string;
  title: string;
  dek: string;
  category: Category;
  date: string;
  cover: string;
  coverAlt: string;
  tags: string[];
  featured?: boolean;
  body: Block[];
};

export type PostSummary = {
  slug: string;
  title: string;
  dek: string;
  category: Category;
  date: string;
  cover: string;
  coverAlt: string;
  readMinutes: number;
};

export const AUTHOR = {
  name: "0xMudit",
  handle: "@0xMudit",
  url: "https://github.com/0xMudit/",
  repo: "https://github.com/0xMudit/x1-chat",
};

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://x1-chat-0x-mudit.vercel.app";

const posts: Post[] = [
  {
    slug: "why-x1-chat-runs-on-your-pc",
    title: "Why X1 Chat runs on your PC",
    dek: "A data center can answer faster. It cannot answer without your message leaving the room. Here is what local inference buys you, what it costs, and the few moments when X1 still touches the network.",
    category: "Product",
    date: "2026-12-19",
    cover: "/blog/local-first.svg",
    coverAlt: "A desktop outline with a glowing processor at its center",
    tags: ["local AI", "privacy", "Qwen", "Windows"],
    featured: true,
    body: [
      {
        type: "p",
        text: "Most AI chat products work the same way: you type, a server thinks, the answer comes back. That is a good trade for a lot of people. X1 Chat makes the opposite trade. The model lives on your Windows machine, the reply is generated there, and the conversation is saved in a SQLite file you can open, copy or delete.",
      },
      { type: "h2", text: "The download is the last big ask" },
      {
        type: "p",
        text: "On first launch, X1 downloads about 615 MiB: Qwen3.5 0.8B Heretic Uncensored and its vision file. After that the app runs offline. Write on a train, study on a flight, or keep a scratch conversation open with the Wi-Fi off. The starter model is small on purpose — it starts quickly on a laptop and still handles everyday questions, short drafts and screenshots.",
      },
      { type: "h2", text: "What local actually buys you" },
      {
        type: "ul",
        items: [
          "**No account.** There is no sign-in, no profile and no usage dashboard.",
          "**No upload.** Prompts, images and replies are processed on your PC. Chat history stays in a local SQLite database.",
          "**No lock-in.** Export any conversation as Markdown or JSON whenever you want.",
          "**No surprise bill.** Local chat is free. Optional connected services can require credentials and charge for usage.",
        ],
      },
      { type: "h2", text: "What it costs" },
      {
        type: "p",
        text: "A 0.8B model is not a frontier model. It can be confidently wrong, and it can produce explicit text. Treat it like a fast first draft, not an authority: check names, numbers and anything you plan to publish. Larger text models are optional if you want slower, stronger answers.",
      },
      {
        type: "p",
        text: "Local also means your hardware does the work. X1 tries a compatible Vulkan GPU and tests that it can generate text. If the driver fails the test, it falls back to the CPU. The model picker shows which processor is active, so a slow reply has a visible reason.",
      },
      { type: "h2", text: "The few moments data leaves your PC" },
      {
        type: "p",
        text: "Local-first is not the same as air-gapped. X1 still needs the network for a short list of jobs:",
      },
      {
        type: "ul",
        items: [
          "**Updates.** The app checks GitHub at startup and every 30 minutes.",
          "**Models.** The starter download and optional models come from Hugging Face.",
          "**Plugins.** A connected service, by definition, receives the request you approve.",
          "**Web search and browser tasks.** Research workflows and multi-step browser tasks use the internet.",
        ],
      },
      {
        type: "callout",
        title: "The rule of thumb",
        text: "If a feature needs the internet, X1 says so before it runs. Everything else stays on the machine.",
      },
      { type: "h2", text: "Who it is for" },
      {
        type: "p",
        text: "People who want a private scratchpad that works on a plane. Students who would rather ask about a PDF than upload it. Developers who want to review a folder of code without shipping it to a vendor. If you need the strongest model available and do not mind the upload, a hosted assistant is still the better tool. X1 is for the other cases.",
      },
      {
        type: "p",
        text: "It is one .exe on Windows 10 or 11 x64, and it asks for 3 GB of free disk space during setup. [Download it here](/download) when you are ready.",
      },
    ],
  },
  {
    slug: "smaller-windows-updates",
    title: "How Beta 17 makes Windows updates smaller",
    dek: "Instead of downloading a full installer again, the updater rebuilds it from blocks already on your disk — then checks the result against the signed release before it installs anything.",
    category: "Engineering",
    date: "2026-12-20",
    cover: "/blog/update-blocks.svg",
    coverAlt: "Stacked blocks flowing into a single verified block",
    tags: ["updates", "release engineering", "SHA-256", "Windows"],
    body: [
      {
        type: "p",
        text: "Every X1 Chat update used to arrive as a complete installer. The app is small, but the GPU, speech and browser runtimes are not, so a UI-only release still cost you the same download as a new engine.",
      },
      { type: "h2", text: "Reuse the parts that did not change" },
      {
        type: "p",
        text: "Beta 17 compares the new installer with the previous signed release and keeps the large files that are byte-for-byte identical: Vulkan shaders and DLLs, the speech runtime, and browser assets. Those blocks stay on your disk. Only the changed application files travel over the network.",
      },
      {
        type: "p",
        text: "Reuse is only safe if it is checked. The release manifest lists every reused block with its offset and SHA-256 hash. The updater verifies each block as it rebuilds the file, then verifies the complete installer against the signed release before running it.",
      },
      { type: "h2", text: "A patch built from a known-good baseline" },
      {
        type: "p",
        text: "The patch is generated in CI against the authenticated Beta 16 update, downloaded as data and never executed. That keeps the build honest: the baseline is a signed artifact, not whatever happened to be on the build machine. If the compressed patch is not smaller than Beta 16's, the build fails instead of shipping a regression.",
      },
      {
        type: "code",
        label: "x1-win-x64-v1.json",
        code: `{
  "channel": "x1-win-x64-v1",
  "version": "2.0.2-beta.17",
  "patch":  { "name": "X1-Chat-Patch-2.0.2-beta.17.gz", "bytes": 41830021, "sha256": "…" },
  "update": { "name": "X1-Chat-Update-2.0.2-beta.17.exe", "bytes": 91357213, "sha256": "…" },
  "parts":  [
    { "file": "resources/engine/vulkan/…", "offset": 0, "size": 4194304, "sha256": "…" }
  ]
}`,
      },
      { type: "h2", text: "Resume, speed and an honest estimate" },
      {
        type: "p",
        text: "A mid-sized download is split into three byte ranges that fetch in parallel and are written in file order, so an interrupted transfer never leaves holes in the saved file. The next attempt starts from the bytes already on disk instead of zero. The progress banner shows MiB/s measured over the last second and an estimate that follows the speed, rather than a number that jumps around.",
      },
      {
        type: "p",
        text: "Three attempts with a short backoff cover a flaky connection. A paused download stays paused. Running out of disk space stops immediately and leaves the partial file in place.",
      },
      { type: "h2", text: "When reuse is not possible" },
      {
        type: "p",
        text: "Older or modified installations may not have the matching blocks. In that case the updater falls back to the app-only download: smaller than the full installer, still model-free, and it keeps your existing Qwen files. The model is never downloaded twice.",
      },
      {
        type: "callout",
        title: "Verify, then install",
        text: "If a single reused block does not match its hash, X1 stops and takes the fallback path. It does not install a file it could not verify.",
      },
      { type: "h2", text: "What it means on a slow connection" },
      {
        type: "p",
        text: "The first update after a fresh install is still a full download. After that, an update that changes only the app should cost a fraction of the installer, and an interrupted download should cost only the bytes it lost.",
      },
    ],
  },
  {
    slug: "meet-yuri-browser-tasks",
    title: "Meet Yuri, the part of X1 Chat that can use your browser",
    dek: "Yuri listens for a wake phrase, plans browser tasks, and waits for your approval before anything leaves the chat. Here is how the loop works — and where it stops.",
    category: "Guide",
    date: "2026-12-17",
    cover: "/blog/yuri-voice.svg",
    coverAlt: "A microphone ring beside a row of voice waveform bars",
    tags: ["Yuri", "voice", "browser automation", "workflows"],
    body: [
      {
        type: "p",
        text: "Yuri is the assistant inside X1 Chat. Chat answers questions. Yuri takes a task, turns it into a short plan, and works through it in a separate browser window while you watch.",
      },
      { type: "h2", text: "A voice that waits for you" },
      {
        type: "p",
        text: "You choose when Yuri listens. Hey Yuri keeps the microphone open for the phrase for up to 30 minutes; wait for Listening before you ask. Starting X1 at sign-in leaves the microphone off. Three shortcuts cover the loop:",
      },
      {
        type: "ul",
        items: [
          "`Ctrl + Shift + Y` — ask Yuri",
          "`Ctrl + Alt + Space` — speak once",
          "`Ctrl + Alt + Y` — stop Yuri",
        ],
      },
      { type: "h2", text: "Tasks are plans you approve" },
      {
        type: "p",
        text: "Choose Browser · Multi-step task in Workflows and describe the outcome. X1 shows up to 12 steps before it opens anything. You review the plan, then watch the steps run in a separate browser window with a temporary profile.",
      },
      {
        type: "p",
        text: "Each interaction is yours to approve. Some sites block automation or need a manual sign-in; when that happens, Yuri stops instead of guessing. The task window closes after ten idle minutes, so a forgotten browser does not sit open all afternoon.",
      },
      { type: "h2", text: "Pick up where you left off" },
      {
        type: "p",
        text: "The useful part is the handoff. After a first task, say “Continue browser then summarize then save notes”. Confirm the save and X1 writes a text file to Downloads with the page address included. Voice is a shortcut for the next instruction, not a separate mode you have to configure.",
      },
      { type: "h2", text: "Try it in five minutes" },
      {
        type: "ol",
        items: [
          "Open Workflows and pick Browser · Multi-step task.",
          "Describe one outcome, such as “Find the opening hours of the city library and save them”.",
          "Review the plan and approve it.",
          "When the window opens, say “Hey Yuri, summarize this page and save notes”.",
        ],
      },
      {
        type: "callout",
        title: "Stop means stop",
        text: "Press Ctrl + Alt + Y at any point. Yuri stops the task and leaves the browser window under your control.",
      },
      {
        type: "p",
        text: "Browser workflows support Firefox, Brave and Google Chrome on Windows. [Read the browser guide](https://github.com/0xMudit/x1-chat/blob/main/docs/browsers.md) for the full list of controls.",
      },
    ],
  },
  {
    slug: "plugins-without-api-keys",
    title: "Plugins without the API-key scavenger hunt",
    dek: "Three documentation services work the moment you enable them. Everything else is a token you choose to add — and a request you approve, one at a time.",
    category: "Guide",
    date: "2026-12-15",
    cover: "/blog/plugin-nodes.svg",
    coverAlt: "A central node connected to three smaller nodes",
    tags: ["plugins", "MCP", "Microsoft Learn", "Cloudflare"],
    body: [
      {
        type: "p",
        text: "Plugins let X1 Chat ask a service a question using its own tools. The design goal is boring on purpose: one tool per plugin, text in, text out, and a review step before anything is sent.",
      },
      { type: "h2", text: "Choose a plugin with /" },
      {
        type: "p",
        text: "Open Plugins in the sidebar and enable a service. In Windows Beta 32, start a message with / and choose a plugin. Try /learn What is DNS? after enabling Microsoft Learn. Write the request, check the destination and the text, then approve it. The reply comes back into the conversation like any other message.",
      },
      { type: "h2", text: "The three that need no key" },
      {
        type: "ul",
        items: [
          "**Microsoft Learn** — documentation and learning paths.",
          "**Cloudflare Docs** — Workers, Pages and platform reference.",
          "**DeepWiki** — repository explanations for public projects.",
        ],
      },
      {
        type: "p",
        text: "They are useful for the questions that used to mean opening three tabs: what a DNS record does, why a Workers binding behaves differently in production, how a repository is structured.",
      },
      { type: "h2", text: "Bring your own token" },
      {
        type: "p",
        text: "GitHub, Linear and Google Workspace need credentials. You provide a token, and X1 uses it for that plugin's requests. Nothing is enabled until you turn it on, and you can disable a plugin at any time.",
      },
      { type: "h2", text: "What a plugin can see" },
      {
        type: "p",
        text: "Only the text you approve in the review step, plus whatever the service already knows from your token. Plugins use the internet, so a plugin request is the one part of X1 Chat that is not local. The rest of the conversation stays on your PC.",
      },
      { type: "h2", text: "Adding your own server" },
      {
        type: "p",
        text: "If you run a Streamable HTTP MCP server you trust, you can add it as a plugin. Each plugin exposes a single tool with text inputs, which keeps the review step readable: you always know what is being sent and where.",
      },
      {
        type: "callout",
        title: "Approve with the destination in view",
        text: "The review step shows the service and the exact text. If either looks wrong, cancel — nothing is sent until you approve.",
      },
      {
        type: "p",
        text: "Read the [plugin setup guide](https://github.com/0xMudit/x1-chat/blob/main/docs/plugins.md) for token scopes and a worked example.",
      },
    ],
  },
  {
    slug: "x1-kashmir-live-tracking-lab",
    title: "X1 Kashmir: a live-tracking lab you can open in a tab",
    dek: "A synthetic ride demo that makes location streams, freshness and backpressure visible. It is also the kind of small, inspectable system this blog wants to write about.",
    category: "Showcase",
    date: "2026-12-12",
    cover: "/blog/kashmir-route.svg",
    coverAlt: "A dashed route crossing contour lines toward a map pin",
    tags: ["X1 Kashmir", "systems design", "maps", "demo"],
    body: [
      {
        type: "p",
        text: "X1 Kashmir is a ride-hailing demo: book a synthetic trip, then watch the vehicle move on a live map. There is no real driver and no real city data. What is real is the engineering underneath — the part that decides how often a position updates, what happens when updates arrive late, and how many of them a map can take before it stops being useful.",
      },
      {
        type: "p",
        text: "Open it at [x1-kashmir.vercel.app](https://x1-kashmir.vercel.app).",
      },
      { type: "h2", text: "Three questions it makes visible" },
      {
        type: "ul",
        items: [
          "**Freshness.** A position from ten seconds ago is a different product from a position from one second ago. The demo shows the difference instead of hiding it behind a spinner.",
          "**Backpressure.** A fast producer and a slow consumer need a policy. Dropping, batching and queueing all look fine until the map is under load.",
          "**Capacity.** Every extra update per second has a cost. The demo is a place to reason about that cost before it becomes a bill.",
        ],
      },
      { type: "h2", text: "Why it belongs here" },
      {
        type: "p",
        text: "Most of what makes software hard is not the feature list; it is the shape of the data moving underneath. A small demo with a visible stream is a better teacher than a diagram, and a better conversation starter than a slide.",
      },
      {
        type: "p",
        text: "It is also the kind of project X1 Chat is built for: read the code, ask questions about it, draft a design note, and keep the notes on your own machine. The assistant is not the point — the thinking is.",
      },
      { type: "h2", text: "Try it, then break it" },
      {
        type: "p",
        text: "Book a ride, watch the stream, and look for the moment the map lags behind the vehicle. That moment is the interesting one.",
      },
      { type: "cta", label: "Open X1 Kashmir", href: "https://x1-kashmir.vercel.app" },
      { type: "cta", label: "More projects on GitHub", href: "https://github.com/0xMudit/" },
    ],
  },
];

export const allPosts = [...posts].sort((a, b) => b.date.localeCompare(a.date));

export const featuredPost =
  allPosts.find((post) => post.featured) ?? allPosts[0];

export function getPost(slug: string) {
  return allPosts.find((post) => post.slug === slug);
}

export function relatedPosts(post: Post, count = 2) {
  const sameCategory = allPosts.filter(
    (item) => item.slug !== post.slug && item.category === post.category,
  );
  const rest = allPosts.filter(
    (item) => item.slug !== post.slug && item.category !== post.category,
  );
  return [...sameCategory, ...rest].slice(0, count);
}

function countWords(blocks: Block[]) {
  let words = 0;
  for (const block of blocks) {
    if (block.type === "ul" || block.type === "ol") {
      words += block.items.join(" ").split(/\s+/).filter(Boolean).length;
    } else if (block.type === "code" || block.type === "cta") {
      continue;
    } else if ("text" in block) {
      words += block.text.split(/\s+/).filter(Boolean).length;
    }
  }
  return words;
}

export function readingTime(post: Post) {
  return Math.max(2, Math.ceil(countWords(post.body) / 200));
}

export function toSummary(post: Post): PostSummary {
  return {
    slug: post.slug,
    title: post.title,
    dek: post.dek,
    category: post.category,
    date: post.date,
    cover: post.cover,
    coverAlt: post.coverAlt,
    readMinutes: readingTime(post),
  };
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso + "T00:00:00Z"));
}

export const categories: Category[] = ["Product", "Engineering", "Guide", "Showcase"];
