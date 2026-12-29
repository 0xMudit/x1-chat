"use client";

import { useState } from "react";
import { ArrowUpLeft, Sparkles, RotateCcw } from "lucide-react";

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
export default function PromptPreview() {
  const [group, setGroup] = useState<keyof typeof examples>("Study");
  const [index, select] = useState<number | null>(null);
  const selected = index === null ? null : examples[group][index];
  return (
    <div className="windows-examples prompt-preview">
      <h3>Try a skill</h3>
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
      <p>Sample prompts and answers. Nothing is sent.</p>
    </div>
  );
}
