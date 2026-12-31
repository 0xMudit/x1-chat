"use client";

import { useState } from "react";
import { ArrowUpLeft, Sparkles, RotateCcw, AudioLines, FileSearch, Puzzle, CodeXml, Check } from "lucide-react";

const examples = {
  Write: [
    ["email-drafter", "Invite a teammate to a design review.", "Bring a sketch or a question. We’ll spend 20 minutes comparing two directions and pick one to prototype."],
    ["plain-language", "Simplify “commence implementation”.", "Start building."],
    ["tone-coach", "Soften “You missed the deadline.”", "I noticed the draft is still open. What would help you finish it?"],
  ],
  Study: [
    ["flashcards", "How do plants make food?", "Q. What powers photosynthesis?\nA. Light energy, captured by chlorophyll."],
    ["quiz-master", "Quiz me on the water cycle.", "What is the name of the process that turns liquid water into vapor?"],
    ["tutor", "Explain gravity with an example.", "Drop a ball. Earth pulls it toward the ground. What do you think happens if you throw it straight up?"],
  ],
  Code: [
    ["code-review", "Review a search box.", "When a slow request finishes last, stale results can replace newer ones. Cancel the previous request as the query changes."],
    ["unit-tests", "Test a shopping cart.", "Start empty. Add the same item twice and check its quantity is two. Remove both and check the total returns to zero."],
    ["release-notes", "Summarize the new voice controls.", "Click Talk to Yuri to start listening. Say “stop Yuri” when you’re done."],
  ],
};
const demos = {
  Plugins: {
    icon: Puzzle, title: "Ask Microsoft Learn", input: "/learn What is DNS?",
    action: "Show sample answer", result: "Microsoft Learn · Example",
    output: "DNS translates domain names into IP addresses so your browser can find a website.",
    hint: "In X1, enable Microsoft Learn in Plugins. Only the text after the command goes to the service.",
  },
  Napolean: {
    icon: FileSearch, title: "Try a slash command", input: "/napolean Find PDFs over 10 MB in Documents",
    action: "Show sample results", result: "Found 2 matching files",
    output: "24.8 MB    Portfolio.pdf\n12.3 MB    Design brief.pdf",
    hint: "Sample files only. In X1, type / and choose Napolean to search your own PC.",
  },
  Dictate: {
    icon: AudioLines, title: "Yuri heard", input: "Move the design review to Friday at three.",
    action: "Insert into notes", result: "Notes · Friday", output: "Move the design review to Friday at three.",
    hint: "In X1, press Ctrl+Alt+D again to insert or Ctrl+Alt+Y to discard.",
  },
  Search: {
    icon: FileSearch, title: "Ask a folder", input: "Where do we collect customer payments?",
    action: "Find a related passage", result: "billing.md · line 12",
    output: "We charge the card when an order ships. Receipts go to the buyer by email.",
    hint: "Semantic search can match related words like payments and charge.",
  },
  Debug: {
    icon: CodeXml, title: "Check a function", input: "function add(a, b) { return a - b }",
    action: "Check add(2, 3) === 5", result: "Example passed · Review before saving",
    output: "− return a - b\n+ return a + b",
    hint: "X1 checks the suggested repair locally. The file stays unchanged until you save.",
  },
};
type Mode = keyof typeof demos | "Skills";

export default function PromptPreview() {
  const [mode, pick] = useState<Mode>("Napolean");
  const [done, finish] = useState(false);
  const demo = mode === "Skills" ? null : demos[mode];
  const [group, setGroup] = useState<keyof typeof examples>("Study");
  const [index, select] = useState<number | null>(null);
  const selected = index === null ? null : examples[group][index];
  return (
    <div className="windows-examples prompt-preview">
      <h3>Try a sample</h3>
      <div className="starter-switch" role="group" aria-label="Preview a feature">
        {(["Napolean", "Plugins", "Skills", "Dictate", "Search", "Debug"] as const).map(name =>
          <button key={name} aria-pressed={mode === name} onClick={()=>{pick(name); finish(false); select(null)}}>{name}</button>
        )}
      </div>
      {demo ? <>
        <div className="sample-draft feature-sample" aria-live="polite">
          <b>{done ? <Check size={17}/> : <demo.icon size={18}/>} {done ? demo.result : demo.title}</b>
          <div className={mode === "Debug" ? "sample-answer code-sample" : "sample-answer"}>{done ? demo.output : demo.input}</div>
          {done && <p>{demo.hint}</p>}
        </div>
        <button className="sample-option" onClick={()=>finish(!done)}>
          {done ? <RotateCcw size={16}/> : <ArrowUpLeft size={16}/>}
          {done ? "Try again" : demo.action}
        </button>
      </> : <>
      <div className="starter-switch" role="group" aria-label="Skill category">
        {(Object.keys(examples) as (keyof typeof examples)[]).map(item =>
          <button key={item} aria-pressed={item === group} onClick={() => {setGroup(item); select(null)}}>{item}</button>
        )}
      </div>
      {selected ? <>
        <div className="sample-draft" aria-live="polite"><b>/{selected[0]}</b> {selected[1]}
          <div className="sample-answer">{selected[2]}</div>
        </div>
        <button className="sample-option" onClick={()=>select(null)}><RotateCcw size={16}/>Choose another skill</button>
      </> : examples[group].map(([id, question],i) =>
        <button key={id} className="sample-option" onClick={()=>select(i)}>
          <Sparkles size={15}/><span><strong>/{id}</strong><br/>{question}</span><ArrowUpLeft size={16}/>
        </button>
      )}
      </>}
      <p>Illustrative examples only. No microphone, files or account needed.</p>
    </div>
  );
}
