"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Moon, Play, Sun } from "lucide-react";

export default function DemoVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  function preview(value: typeof theme) {
    video.current?.pause();
    setPlaying(false);
    setTheme(value);
  }

  function play() {
    const player = video.current;
    if (!player) return;
    setPlaying(true);
    setFailed(false);
    void player.play().then(() => player.focus()).catch(error => {
      if (error.name !== "AbortError") {
        setPlaying(false);
        setFailed(true);
      }
    });
  }

  return (
    <figure className="product-shot" aria-label="X1 Chat workspace and short film">
      <div className="demo-bar">
        <div role="group" aria-label="Preview appearance">
          <button type="button" aria-pressed={!playing && theme === "dark"} onClick={() => preview("dark")}>
            <Moon size={15} aria-hidden="true" /> Dark
          </button>
          <button type="button" aria-pressed={!playing && theme === "light"} onClick={() => preview("light")}>
            <Sun size={16} aria-hidden="true" /> Light
          </button>
        </div>
        <button type="button" className="play-demo" onClick={play} aria-pressed={playing}
          aria-label="Play 60-second X1 Chat demo">
          <Play size={14} fill="currentColor" aria-hidden="true" /> Watch demo · 1:00
        </button>
      </div>
      <div className="demo-stage">
        {!playing && <Image src={`/workspace-14-${theme}.png`} unoptimized priority width={2304} height={1296}
          alt={`X1 Chat Beta 14 in ${theme} mode with quick starts and Talk to Yuri beside the message box`} />}
        <video ref={video} controls playsInline preload="none" hidden={!playing} tabIndex={playing ? 0 : -1}
          aria-label="Off the Grid, a 60-second X1 Chat film featuring Yuri" width="1440" height="810"
          poster="/x1-demo-poster.jpg?film=off-grid" onError={() => { setPlaying(false); setFailed(true); }}
          onEnded={() => setPlaying(false)}>
          <source src="/x1-demo.mp4?film=off-grid" type="video/mp4" />
          <track kind="captions" src="/x1-demo.en.vtt?film=off-grid" srcLang="en" label="English" />
        </video>
      </div>
      {failed && <figcaption>Can’t play the video here? <a href="/x1-demo.mp4?film=off-grid">Open the MP4</a> or <a href="/x1-demo.en.vtt?film=off-grid">read the captions</a>.</figcaption>}
    </figure>
  );
}
