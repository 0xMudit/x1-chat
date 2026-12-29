import Image from "next/image";
import { ArrowUpRight, Github, MessagesSquare } from "lucide-react";
import StarterBoard from "@/components/StarterBoard";
import Certificate from "@/components/Certificate";
import { community } from "@/lib/community";
import { REPO } from "@/lib/release";
export const metadata = {
  title: "Contributors",
  description:
    "Meet X1 Chat contributors, find a first issue and see this week’s open-source work.",
  alternates: { canonical: "/contributors" },
};
export const revalidate = 3600;

export default async function Contributors() {
  const { contributors, changes, weekly, leaders, month, available, snapshot } =
    await community();
  const when = new Date(month + "-01T00:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <main id="main-content" tabIndex={-1} className="community">
      <section className="community-hero">
        <div className="kicker">X1 Chat / Contributors</div>
        <h1>
          Build X1 <em>with us.</em>
        </h1>
        <p>
          Make Yuri easier to use, improve local chat or fix a confusing
          instruction. The core tests run without a model or microphone.
        </p>
        <div className="community-links">
          <a className="pill" href="#start">
            Find a first issue ↓
          </a>
          <a href={REPO + "/blob/main/CONTRIBUTING.md"}>
            Setup guide <ArrowUpRight size={17} />
          </a>
        </div>
      </section>
      <nav className="jump" aria-label="Contributors">
        <a href="#start">First issues</a>
        <a href="#people">Contributors</a>
        <a href="#week">Weekly updates</a>
        <a href="/roadmap">Roadmap ↗</a>
      </nav>
      <section id="start" className="community-section">
        <div className="kicker">01 / Get started</div>
        <h2>Pick a small change.</h2>
        <p>
          Check the GitHub thread and leave a comment with your plan. Need help?{" "}
          <a href={REPO + "/discussions/categories/q-a"}>
            Ask for guidance in Q&amp;A
          </a>{" "}
          with the issue number.
        </p>
        <StarterBoard items={available} />
        <div className="community-links">
          <a
            href={
              REPO +
              "/issues?q=is%3Aopen+is%3Aissue+label%3A%22good+first+issue%22"
            }
          >
            Browse all first issues <ArrowUpRight size={16} />
          </a>
          <a href={REPO + "/blob/main/docs/testing.md"}>Testing guide ↗</a>
        </div>
      </section>
      <section id="people" className="community-section">
        <div className="kicker">02 / Credits</div>
        <h2>Meet the contributors.</h2>
        {leaders.length > 0 && (
          <aside className="spotlight">
            <div className="kicker">{when} · Contributor spotlight</div>
            <h3>
              {leaders.map((login) => (
                <a href={"https://github.com/" + login} key={login}>
                  @{login}{" "}
                </a>
              ))}
            </h3>
            <p>
              Most merged community pull requests for {when} among the latest
              100 closed PRs. Ties share the spotlight.
            </p>
          </aside>
        )}
        <p>
          Ranked by commits on GitHub. Print a contribution certificate linked
          to a recent merged pull request.
        </p>
        <ol className="roster">
          {contributors.map(({ login, contributions }, i) => {
            const pr = changes.find((item) => item.login === login);
            return (
              <li key={login}>
                <small>{String(i + 1).padStart(2, "0")}</small>
                <a href={"https://github.com/" + login}>
                  <Image
                    unoptimized
                    src={"https://github.com/" + login + ".png?size=88"}
                    alt=""
                    width={38}
                    height={38}
                  />
                  {login}
                </a>
                <span>
                  {contributions} {contributions === 1 ? "commit" : "commits"}
                </span>
                {pr && <Certificate pr={pr} />}
              </li>
            );
          })}
        </ol>
        <a href={REPO + "/graphs/contributors"}>Full GitHub history ↗</a>
      </section>
      <section id="week" className="community-section">
        <div className="kicker">03 / Updates</div>
        <h2>{weekly.length ? "This week’s merges." : "Recent merges."}</h2>
        <p>
          {weekly.length
            ? "The past seven days on the main branch."
            : "The latest changes on the main branch."}{" "}
          {snapshot
            ? "Some lists use the last published snapshot. Check GitHub for current status."
            : "Updated hourly from GitHub."}
        </p>
        <div className="change-list">
          {(weekly.length ? weekly : changes).slice(0, 8).map((pr) => (
            <a href={REPO + "/pull/" + pr.number} key={pr.number}>
              <small>#{pr.number}</small>
              <strong>{pr.title}</strong>
              <span>@{pr.login}</span>
              <ArrowUpRight size={16} />
            </a>
          ))}
        </div>
        <div className="community-links">
          <a href={REPO + "/discussions"}>
            <MessagesSquare size={18} /> Join Discussions
          </a>
          <a href={REPO + "/pulls?q=is%3Apr+is%3Amerged"}>
            <Github size={18} /> All merges
          </a>
        </div>
      </section>
    </main>
  );
}
