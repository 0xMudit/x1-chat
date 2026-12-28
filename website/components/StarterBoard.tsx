"use client";
import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Code2,
  Mic,
  MessagesSquare,
  Globe,
} from "lucide-react";
import type { starters } from "@/lib/community";

const icons = {
  Yuri: Mic,
  Chat: MessagesSquare,
  Docs: BookOpen,
  Tooling: Code2,
  Website: Globe,
};
export default function StarterBoard({
  items,
}: {
  items: ReadonlyArray<(typeof starters)[number]>;
}) {
  const [area, setArea] = useState("All");
  const [more, setMore] = useState(false);
  const matches = items.filter((row) => area === "All" || area === row[1]);
  if (!items.length)
    return (
      <p>These tasks have been picked up. Browse the open issues below.</p>
    );
  return (
    <>
      <div className="filters" role="group" aria-label="Filter first issues">
        {["All", ...Array.from(new Set(items.map((item) => item[1])))].map(
          (tag) => (
            <button
              key={tag}
              aria-pressed={tag === area}
              onClick={() => {
                setArea(tag);
                setMore(false);
              }}
            >
              {tag}
            </button>
          ),
        )}
      </div>
      <div className="starter-grid">
        {matches
          .slice(0, more ? undefined : 6)
          .map(([id, group, title, body]) => {
            const Icon = icons[group];
            return (
              <a
                key={id}
                href={"https://github.com/0xMudit/x1-chat/issues/" + id}
              >
                <span>
                  <Icon size={17} />
                  {group}
                  <small>#{id}</small>
                  <ArrowUpRight size={17} />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </a>
            );
          })}
      </div>
      {matches.length > 6 && (
        <button
          className="more-tasks"
          onClick={() => setMore(!more)}
          aria-expanded={more}
        >
          {more ? "Show fewer tasks" : "Show all " + matches.length + " tasks"}
        </button>
      )}
    </>
  );
}
