import {
  ArrowUpRight,
  CheckCircle2,
  CircleDashed,
  GitBranch,
} from "lucide-react";
import { tracks } from "@/lib/community";
import { REPO } from "@/lib/release";

export const metadata = {
  title: "Public roadmap",
  description:
    "Follow X1 Chat releases, proposed improvements to Yuri and platform plans on GitHub.",
  alternates: { canonical: "/roadmap" },
};
function TrackList({ platforms }: { platforms: boolean }) {
  return (
    <div className="track-list">
      {tracks
        .slice(platforms ? 4 : 0, platforms ? undefined : 4)
        .map(([area, title, body, tasks]) => (
          <article key={area}>
            <span>
              <CircleDashed size={16} />
              {area}
            </span>
            <div>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
            <div className="track-tasks">
              {tasks.map(([id, label]) => (
                <a href={REPO + "/issues/" + id} key={id}>
                  <small>#{id}</small>
                  {label} <ArrowUpRight size={14} />
                </a>
              ))}
            </div>
          </article>
        ))}
    </div>
  );
}
export default function Roadmap() {
  return (
    <main id="main-content" tabIndex={-1} className="community">
      <section className="community-hero roadmap-hero">
        <div className="kicker">X1 Chat / Public roadmap</div>
        <h1>
          Where X1 <em>goes next.</em>
        </h1>
        <p>
          Follow a feature from the first proposal to a release. Each task links
          to its GitHub discussion, acceptance criteria and current status.
        </p>
        <div className="community-links">
          <a className="pill" href={REPO + "/discussions/categories/ideas"}>
            Suggest an idea <ArrowUpRight size={17} />
          </a>
          <a href="/contributors#start">
            <GitBranch size={17} /> Contribute
          </a>
        </div>
      </section>
      <nav className="jump" aria-label="Roadmap">
        <a href="#released">Released</a>
        <a href="#priorities">Priorities</a>
        <a href="#platforms">New platforms</a>
      </nav>
      <section id="released" className="community-section">
        <div className="kicker">Released</div>
        <h2>Available today.</h2>
        <div className="release-grid">
          <a href={REPO + "/releases/tag/v2.0.2-beta.25"}>
            <span>
              <CheckCircle2 size={18} />
              Windows · Beta 25
            </span>
            <h3>Resume a draft or a Yuri task</h3>
            <p>
              Return to saved tabs, ask a local question with X1 Quick and export Canvas drafts to Word or PowerPoint. Yuri can save eligible remaining steps for review after restarting.
            </p>
            <strong>Release notes ↗</strong>
          </a>
          <a href="/download#android">
            <span>
              <CheckCircle2 size={18} />
              Android · Public beta
            </span>
            <h3>Chat on your phone</h3>
            <p>
              Install the Android APK and choose an on-device model. Your model
              and chats stay on the phone during in-place updates.
            </p>
            <strong>Installation guide ↗</strong>
          </a>
        </div>
      </section>
      <section id="priorities" className="community-section">
        <div className="kicker">Open for contribution</div>
        <h2>What needs work.</h2>
        <p>
          These are proposed improvements. Check the issue before starting and
          share your approach with other contributors.
        </p>
        <TrackList platforms={false} />
      </section>
      <section id="platforms" className="community-section">
        <div className="kicker">Exploring</div>
        <h2>New platforms.</h2>
        <p>
          macOS, Linux and iOS are in planning. There are no public builds or
          confirmed release dates for these platforms.
        </p>
        <TrackList platforms />
        <div className="community-links">
          <a href={REPO + "/issues"}>All issues ↗</a>
          <a href="/changelog">Release history →</a>
        </div>
      </section>
    </main>
  );
}
