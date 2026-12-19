"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";

export default function DemoVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  function play() {
    const player = video.current;
    if (!player) return;
    player.controls = true;
    setStarted(true);
    player.focus();
    void player.play().catch(error => {
      if (error.name !== "AbortError") setFailed(true);
    });
  }

  return (
    <figure className="product-shot" aria-label="Off the Grid · An X1 Chat short film">
      <div className="demo-stage">
        <video ref={video} playsInline controls={started} preload="none" tabIndex={started ? 0 : -1}
          aria-label="Off the Grid, a 60-second X1 Chat film featuring Yuri" width="1440" height="810"
          poster="/x1-demo-poster.jpg?film=off-grid" onError={() => setFailed(true)}
          onEnded={() => { setStarted(false); video.current?.load(); }}>
          <source src="/x1-demo.mp4?film=off-grid" type="video/mp4" />
          <track kind="captions" src="/x1-demo.en.vtt?film=off-grid" srcLang="en" label="English" />
        </video>
        {!started && !failed && <button type="button" className="play-demo" aria-label="Play 60-second X1 Chat demo" onClick={play}>
          <span><Play fill="currentColor" aria-hidden="true" /></span>
        </button>}
      </div>
      {!failed && <figcaption className="film-credit">AI narration · App interactions shortened for the film</figcaption>}
      {failed && <figcaption>Can’t play the video here? <a href="/x1-demo.mp4?film=off-grid">Open the MP4</a> or <a href="/x1-demo.en.vtt?film=off-grid">read the captions</a>.</figcaption>}
    </figure>
  );
}
