"use client";
import { useRef } from "react";
import type { Change } from "@/lib/community";
import { Award, X } from "lucide-react";

export default function Certificate({ pr }: { pr: Change }) {
  const ref = useRef<HTMLDialogElement>(null);
  const url = "https://github.com/0xMudit/x1-chat/pull/" + pr.number;
  return (
    <>
      <button
        className="cert-open"
        onClick={() => ref.current?.showModal()}
        aria-label={"Contribution certificate for " + pr.login}
      >
        <Award size={18} /> Certificate
      </button>
      <dialog
        className="certificate"
        ref={ref}
        aria-label="Certificate of contribution"
      >
        <button
          className="cert-close"
          aria-label="Close certificate"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <div className="cert-body">
          <div className="kicker">X1 Chat · Open source</div>
          <h2>Certificate of contribution</h2>
          <strong>@{pr.login}</strong>
          <p>Thank you for contributing to X1 Chat.</p>
          <h3>{pr.title}</h3>
          <p>
            Merged on {pr.merged_at.slice(0, 10)} ·{" "}
            <a href={url}>PR #{pr.number}</a>
          </p>
          <small>{url}</small>
        </div>
        <button className="pill" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </dialog>
    </>
  );
}
