"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Moon, Play, Sun } from "lucide-react";

export default function DemoVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [poster, setPoster] = useState(true);

  function preview(value: typeof theme) {
    video.current?.pause();
    setPoster(false);
    setPlaying(false);
    setTheme(value);
  }

  function play() {
    const player = video.current;
    if (!player) return;
    setPlaying(true);
    setFailed(false);
    void player
      .play()
      .then(() => player.focus())
      .catch((error) => {
        if (error.name !== "AbortError") {
          setPlaying(false);
          setFailed(true);
        }
      });
  }

  return (
    <figure
      id="watch-yuri"
      className="product-shot"
      aria-label="X1 Chat workspace and Yuri demo"
    >
      <div className="demo-bar">
        <div role="group" aria-label="Preview appearance">
          <button
            type="button"
            aria-pressed={!poster && !playing && theme === "dark"}
            onClick={() => preview("dark")}
          >
            <Moon size={15} aria-hidden="true" /> Dark
          </button>
          <button
            type="button"
            aria-pressed={!playing && theme === "light"}
            onClick={() => preview("light")}
          >
            <Sun size={16} aria-hidden="true" /> Light
          </button>
        </div>
        <button
          type="button"
          className="play-demo"
          onClick={play}
          aria-pressed={playing}
          aria-label="Play 30-second Yuri demo"
        >
          <Play size={14} fill="currentColor" aria-hidden="true" /> Watch Yuri ·
          0:30
        </button>
      </div>
      <div className="demo-stage">
        {!playing && poster && (
          <button
            className="film-cover"
            type="button"
            onClick={play}
            aria-label="Play Hey Yuri"
          >
            <Image
              alt="Hey, Yuri."
              unoptimized
              priority
              src="/yuri-poster.jpg"
              width={1440}
              height={810}
            />
            <span>
              <Play size={28} fill="currentColor" />
            </span>
          </button>
        )}
        {!playing && !poster && (
          <Image
            src={`/workspace-15-${theme}.png`}
            unoptimized
            width={2304}
            height={1296}
            alt={`X1 Chat Beta 15 in ${theme} mode with quick starts and Talk to Yuri beside the message box`}
          />
        )}
        <video
          ref={video}
          controls
          playsInline
          preload="none"
          hidden={!playing}
          tabIndex={playing ? 0 : -1}
          aria-label="Hey Yuri, a 30-second demo for Windows"
          width="1440"
          height="810"
          poster="/yuri-poster.jpg"
          onError={() => {
            setPlaying(false);
            setFailed(true);
          }}
          onEnded={() => {
            setPlaying(false);
            setPoster(true);
          }}
        >
          <source src="/yuri.mp4" type="video/mp4" />
          <track
            kind="captions"
            src="/yuri.en.vtt"
            srcLang="en"
            label="English"
          />
        </video>
      </div>
      {failed && (
        <figcaption>
          Can’t play the video here? <a href="/yuri.mp4">Open the MP4</a> or{" "}
          <a href="/yuri.en.vtt">read the captions</a>.
        </figcaption>
      )}
    </figure>
  );
}
