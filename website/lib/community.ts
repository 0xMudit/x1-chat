import people from "./people.json";
import merged from "./merged.json";

export type Person = (typeof people)[number];
export type Change = (typeof merged)[number];
export const validLogin = (name: unknown): name is string =>
  typeof name === "string" && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(name);

export const starters = [
  [
    536,
    "Chat",
    "List supported file types",
    "Show the accepted extensions beside the attachment control.",
  ],
  [
    331,
    "Yuri",
    "Label the dock close button",
    "Make the icon understandable to someone using a screen reader.",
  ],
  [
    465,
    "Docs",
    "Explain model catalog entries",
    "Document each required field with a small example.",
  ],
  [
    393,
    "Website",
    "Identify release platforms",
    "Help readers distinguish Android releases from Windows builds.",
  ],
  [
    752,
    "Tooling",
    "Name the CI steps",
    "Give each step in the checks workflow a clear name.",
  ],
  [
    466,
    "Yuri",
    "Number confirmation steps",
    "Make the order of proposed actions easy to review.",
  ],
  [
    535,
    "Chat",
    "Label code blocks",
    "Show the language when a Markdown code fence includes one.",
  ],
  [
    826,
    "Docs",
    "Explain when setup needs Wi-Fi",
    "Distinguish the first download from later offline use.",
  ],
  [
    394,
    "Chat",
    "Preview export extensions",
    "Show which file type will be saved before the user exports.",
  ],
  [
    538,
    "Yuri",
    "List navigation commands",
    "Add supported verbs and examples to the command picker.",
  ],
  [
    753,
    "Chat",
    "Unify shortcut labels",
    "Use consistent modifier names in the keyboard help panel.",
  ],
  [
    827,
    "Yuri",
    "Date saved research notes",
    "Include the retrieval date alongside the source.",
  ],
  [
    537,
    "Docs",
    "Explain temperature",
    "Compare two examples in generation settings.",
  ],
  [
    751,
    "Chat",
    "Show the active file extension",
    "Make the file type visible in project editor details.",
  ],
  [
    823,
    "Tooling",
    "List built release files",
    "Add the artifact names to the release job summary.",
  ],
] as const;

export const tracks = [
  [
    "Windows",
    "Faster startup",
    "Measure the wait between opening X1 and receiving the first answer on low-memory and GPU-equipped PCs.",
    [
      [239, "Repeatable startup tests"],
      [232, "Hardware coverage"],
    ],
  ],
  [
    "Yuri",
    "Clearer permissions",
    "Make each proposed action and the difference between viewing and controlling a window easier to understand.",
    [
      [396, "Window permissions"],
      [466, "Numbered steps"],
    ],
  ],
  [
    "Chat",
    "Better document previews",
    "Let readers choose pages, check the exact passages and exclude sensitive paragraphs before sending.",
    [
      [491, "PDF page ranges"],
      [500, "Copy excerpts"],
      [509, "Exclude paragraphs"],
    ],
  ],
  [
    "Android",
    "Simpler setup",
    "Explain accessibility access and show how to upgrade in place without losing local data.",
    [
      [327, "Access guide"],
      [461, "Upgrade help"],
    ],
  ],
  [
    "macOS",
    "A native Mac experience",
    "Document packaging requirements and reserve room for native window controls.",
    [
      [156, "DMG packaging"],
      [819, "Window controls"],
    ],
  ],
  [
    "Linux",
    "A Linux desktop build",
    "Check AppImage assumptions and explain the Wayland screen-sharing picker.",
    [
      [162, "AppImage"],
      [459, "Wayland"],
    ],
  ],
  [
    "iOS",
    "A first iPhone build",
    "Map the Expo setup, microphone prompt and TestFlight onboarding steps.",
    [
      [168, "Build plan"],
      [460, "Voice access"],
      [821, "TestFlight"],
    ],
  ],
] as const;

async function github(route: string) {
  const res = await fetch(
    "https://api.github.com/repos/0xMudit/x1-chat/" + route,
    {
      headers: { "User-Agent": "x1-chat-community" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!res.ok) throw Error("GitHub unavailable");
  const rows = await res.json();
  if (!Array.isArray(rows)) throw Error("Invalid feed");
  return rows;
}

export async function community() {
  const [authors, prs, issues] = await Promise.all([
    github("contributors?per_page=100")
      .then((rows) =>
        rows
          .filter(
            (p) =>
              p.type === "User" &&
              validLogin(p.login) &&
              Number.isSafeInteger(p.contributions),
          )
          .map(
            ({ login, contributions }) => ({ login, contributions }) as Person,
          ),
      )
      .catch(() => []),
    github("pulls?state=closed&sort=updated&direction=desc&per_page=100")
      .then((rows) =>
        rows
          .filter(
            (p) =>
              p.base?.ref === "main" &&
              p.merged_at &&
              p.user?.type === "User" &&
              validLogin(p.user.login) &&
              Number.isSafeInteger(p.number) &&
              typeof p.title === "string",
          )
          .map(
            (p) =>
              ({
                login: p.user.login,
                number: p.number,
                title: p.title,
                merged_at: p.merged_at,
              }) as Change,
          ),
      )
      .catch(() => []),
    github("issues?labels=good%20first%20issue&state=open&per_page=100")
      .then(
        (rows) =>
          new Set(
            rows
              .filter((i) => !i.assignees?.length && !i.pull_request)
              .map((i) => i.number),
          ),
      )
      .catch(() => null),
  ]);
  const changes = (prs.length ? prs : merged).sort((a, b) =>
    b.merged_at.localeCompare(a.merged_at),
  );
  const contributors = authors.length ? authors : people;
  const month = changes[0].merged_at.slice(0, 7);
  const counts = new Map<string, number>();
  for (const p of changes)
    if (p.login !== "0xMudit" && p.merged_at.startsWith(month))
      counts.set(p.login, (counts.get(p.login) || 0) + 1);
  const most = Math.max(0, ...Array.from(counts.values()));
  const leaders = Array.from(counts)
    .filter(([, n]) => n === most)
    .map(([name]) => name);
  const since = Date.now() - 7 * 86400000;
  return {
    contributors,
    changes,
    leaders,
    month,
    weekly: changes.filter((p) => Date.parse(p.merged_at) >= since),
    snapshot: !authors.length || !prs.length || !issues,
    available: starters.filter(([id]) => !issues || issues.has(id)),
  };
}
