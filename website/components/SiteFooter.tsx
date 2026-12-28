import Image from "next/image";
import { REPO } from "@/lib/release";

export default function SiteFooter() {
  return (
    <footer className="colophon">
      <a href="/" className="wordmark"><Image unoptimized src="/logo.svg" width={30} height={30} alt="" />X1 Chat</a>
      <a href="/download">Download</a>
      <a href="/contributors">Contributors</a>
      <a href="/roadmap">Roadmap</a>
      <a href={REPO+"/discussions"}>Discussions ↗</a>
      <a href="/#faq">FAQ</a>
      <a href="/blog">Blog</a>
      <a href="/changelog">Changelog</a>
      <a href={REPO + "/blob/main/docs/yuri.md"}>Yuri guide</a>
      <a href={REPO}>Source code</a>
      <a href={REPO + "/issues/new"}>Report an issue ↗</a>
    </footer>
  );
}
