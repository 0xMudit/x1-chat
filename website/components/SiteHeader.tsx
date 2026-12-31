import { NewYear, FestiveMark } from "./NewYear";
import Image from "next/image";
import { ArrowDownToLine, Github } from "lucide-react";
import MobileMenu from "./MobileMenu";
import { REPO } from "@/lib/release";

export default function SiteHeader() {
  return (
    <>
    <NewYear />
    <header className="mast">
      <a href="/" className="wordmark">
        <FestiveMark><Image unoptimized src="/logo.svg" width={36} height={36} alt="" /></FestiveMark>
        X1 Chat
      </a>
      <nav aria-label="Main navigation">
        <a href="/#yuri">Yuri</a>
        <a href="/#features">Features</a>
        <a href="/contributors">Contributors</a>
        <a href="/roadmap">Roadmap</a>
        <a href="/blog">Blog</a>
        <a href="/changelog">Changelog</a>
      </nav>
      <div className="mast-actions">
        <a className="repo-icon" href={REPO} aria-label="X1 Chat on GitHub">
          <Github size={21} />
        </a>
        <a href="/download" className="pill small">
          <ArrowDownToLine size={16} />
          Download
        </a>
        <MobileMenu>
          <a href="/#yuri">Yuri</a>
          <a href="/#features">Features</a>
          <a href="/contributors">Contributors</a>
          <a href="/roadmap">Roadmap</a>
          <a href="/blog">Blog</a>
          <a href="/changelog">Changelog</a>
          <a href={REPO + "/discussions"}>Discussions ↗</a>
          <a href={REPO}>GitHub ↗</a>
        </MobileMenu>
      </div>
    </header>
    </>
  );
}
