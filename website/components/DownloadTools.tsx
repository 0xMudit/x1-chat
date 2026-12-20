"use client";

import { useEffect, useState } from "react";
import { Copy, Check } from "lucide-react";

export function Checksum({ value, kind }: { value: string, kind: string }) {
  const [state, setState] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("Copied");
    } catch {
      setState("Select and copy the code above.");
    }
  }
  return <div className="checksum">
    <code>{value}</code>
    <button type="button" className="quiet-link" onClick={copy} aria-label={"Copy " + kind + " SHA-256"}>
      {state === "Copied" ? <Check size={15}/> : <Copy size={15}/>} Copy SHA-256
    </button>
    <span role="status">{state}</span>
  </div>;
}

export function PlatformHint() {
  const [hint, setHint] = useState("");
  useEffect(() => {
    const ua = navigator.userAgent;
    if (!/Windows NT/i.test(ua) || /Windows Phone|Android|iPhone|iPad/i.test(ua)) {
      setHint("This installer runs on Windows 10 or 11 x64. Open this page on a compatible PC to install X1 Chat.");
    } else if (/ARM64|aarch64|Windows NT [56]\.|Windows NT [0-9.]+; (?:Win32|x86)[;)]/i.test(ua)) {
      setHint("Check your PC’s system type before installing. This beta targets Windows 10 or 11 x64.");
    }
  }, []);
  return hint ? <small role="status" className="platform-hint">{hint}</small> : null;
}
