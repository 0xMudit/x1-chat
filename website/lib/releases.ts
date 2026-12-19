export type Release = {
  tag_name: string;
  name: string | null;
  published_at: string;
  body: string | null;
  html_url: string;
};

export const REPO_SLUG = "0xMudit/x1-chat";

export async function getReleases(limit = 20): Promise<Release[]> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${REPO_SLUG}/releases?per_page=${limit}`,
      {
        next: { revalidate: 600 },
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "x1-chat-website",
        },
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as Release[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
