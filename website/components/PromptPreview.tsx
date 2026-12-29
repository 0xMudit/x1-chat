"use client";

import { useState } from "react";
import { ArrowUpLeft, Sparkles, RotateCcw } from "lucide-react";

const examples = {
  Write: ["a professional email about ", "a short story about ", "a Python script to "],
  Explain: ["how ", "the difference between ", "this in simple terms"],
  Plan: ["a trip to ", "my week"],
};

export default function PromptPreview() {
  const [starter, setStarter] = useState<keyof typeof examples>("Write");
  const [ending, setEnding] = useState("");
  return (
    <div className="windows-examples prompt-preview">
      <h3>Try a prompt starter</h3>
      <div className="starter-switch" role="group" aria-label="Prompt starter">
        {(Object.keys(examples) as (keyof typeof examples)[]).map(item =>
          <button key={item} aria-pressed={item === starter} onClick={() => {setStarter(item); setEnding("")}}>{item}</button>
        )}
      </div>
      <div className="sample-draft" aria-live="polite">{starter} {ending}<span aria-hidden="true"/></div>
      {ending ?
        <button className="sample-option" onClick={() => setEnding("")}><RotateCcw size={16}/>Show suggestions again</button> :
        examples[starter].map(option =>
          <button key={option} className="sample-option" onClick={() => setEnding(option)}>
            <Sparkles size={15}/><span>{starter} <strong>{option}</strong></span><ArrowUpLeft size={16}/>
          </button>
        )}
      <p>Preview only. Selecting a suggestion fills the draft. Nothing is sent.</p>
    </div>
  );
}
