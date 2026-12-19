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
    <figure className="product-shot" aria-label="X1 Chat video tour">
      <div className="demo-stage">
        <video ref={video} playsInline controls={started} preload="none" tabIndex={started ? 0 : -1}
          aria-label="A minute with Yuri, a 60-second X1 Chat demo" width="1440" height="810"
          poster="/x1-demo-poster.jpg" onError={() => setFailed(true)}
          onEnded={() => { setStarted(false); video.current?.load(); }}>
          <source src="/x1-demo.mp4" type="video/mp4" />
          <track kind="captions" src="/x1-demo.en.vtt" srcLang="en" label="English" />
        </video>
        {!started && !failed && <button type="button" className="play-demo" aria-label="Play 60-second X1 Chat demo" onClick={play}>
          <span><Play fill="currentColor" aria-hidden="true" /></span>
        </button>}
      </div>
      {failed && <figcaption>Can’t play the video here? <a href="/x1-demo.mp4">Open the MP4</a> or <a href="/x1-demo.en.vtt">read the captions</a>.</figcaption>}
    </figure>
  );
}
