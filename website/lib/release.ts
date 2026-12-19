import beta from "./beta.json";

export const REPO = "https://github.com/0xMudit/x1-chat";

// GitHub's latest endpoint skips prereleases. Keep every CTA and checksum
// on the same artifact, including when the API is unavailable.
export async function getLatestRelease() {
  return {
    ...beta,
    downloadUrl: `${REPO}/releases/download/v${beta.version}/${beta.filename}`,
    sizeLabel: `${(beta.bytes / 1048576).toFixed(1)} MiB`,
    releaseUrl: `${REPO}/releases/tag/v${beta.version}`,
  };
}
