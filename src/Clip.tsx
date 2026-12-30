import { useEffect, useRef, useState, type RefObject } from "react";
import type { Clip as ClipT } from "./exercises";

// The parts of YouTube's own player that this page uses.
export type Player = {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(s: number, allow: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  setPlaybackRate(r: number): void;
  destroy(): void;
};
type YTApi = { Player: new (el: HTMLElement, o: unknown) => Player };
declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}
let api: Promise<YTApi> | null = null;
function loadApi(): Promise<YTApi> {
  api ??= new Promise<YTApi>((ok, no) => {
    if (window.YT?.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT as YTApi);
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      api = null;
      no(new Error("blocked"));
    };
    document.head.append(s);
  });
  return api;
}

/** Plays only the part of a YouTube video between s and e, on repeat and muted. */
export function ClipPlayer({
  clip,
  title,
  edit = false,
  playerRef,
}: {
  clip: ClipT;
  title: string;
  edit?: boolean;
  playerRef?: RefObject<Player | null>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mine = useRef<Player | null>(null);
  const range = useRef(clip);
  range.current = clip;
  const [bad, setBad] = useState("");
  const [on, setOn] = useState(true);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let dead = false;
    let tick = 0;
    let p: Player | null = null;
    setBad("");
    setSlow(false);
    const host = box.current;
    if (!host) return;
    const el = document.createElement("div");
    host.replaceChildren(el);
    const slowNet = window.setTimeout(() => !p && setBad("The video is taking a while."), 12000);
    loadApi()
      .then((YT) => {
        if (dead) return;
        new YT.Player(el, {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          videoId: clip.yt,
          playerVars: {
            autoplay: 1,
            mute: 1,
            playsinline: 1,
            rel: 0,
            controls: edit ? 1 : 0,
            fs: edit ? 1 : 0,
            iv_load_policy: 3,
            start: Math.floor(range.current.s),
          },
          events: {
            onReady: (ev: { target: Player }) => {
              if (dead) return;
              p = ev.target;
              mine.current = p;
              if (playerRef) playerRef.current = p;
              clearTimeout(slowNet);
              setBad("");
              p.mute();
              p.seekTo(range.current.s, true);
              p.playVideo();
              if (!edit)
                tick = window.setInterval(() => {
                  const { s, e } = range.current;
                  const t = p?.getCurrentTime() ?? 0;
                  if (e > s && (t >= e - 0.15 || t < s - 1.5)) p?.seekTo(s, true);
                }, 150);
            },
            onStateChange: (ev: { data: number; target: Player }) => {
              if (dead) return;
              if (ev.data === 0 && !edit) {
                ev.target.seekTo(range.current.s, true);
                ev.target.playVideo();
              }
              if (ev.data === 1) setOn(true);
              if (ev.data === 2) setOn(false);
            },
            onError: () => !dead && setBad("This video can't play here."),
          },
        });
      })
      .catch(() => !dead && setBad("YouTube didn't load. Check your connection."));
    return () => {
      dead = true;
      clearTimeout(slowNet);
      clearInterval(tick);
      if (playerRef) playerRef.current = null;
      mine.current = null;
      try {
        p?.destroy();
      } catch {
        /* already gone */
      }
      host.replaceChildren();
    };
    // Only a different video needs a new player; the range is read live.
  }, [clip.yt, edit, playerRef]);

  useEffect(() => {
    if (!edit) mine.current?.seekTo(clip.s, true);
  }, [clip.s, clip.e, edit]);

  const url = `https://www.youtube.com/watch?v=${clip.yt}&t=${Math.floor(clip.s)}s`;
  return (
    <figure className="clip">
      <div className="screen" ref={box} role="group" aria-label={`${title} video`} />
      {bad && (
        <p className="bad" role="status">
          {bad} <a href={url} target="_blank" rel="noreferrer">Watch it on YouTube</a>
        </p>
      )}
      {!edit && (
        <figcaption>
          <button type="button" onClick={() => (on ? mine.current?.pauseVideo() : mine.current?.playVideo())}>
            {on ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            aria-pressed={slow}
            onClick={() => {
              mine.current?.setPlaybackRate(slow ? 1 : 0.5);
              setSlow(!slow);
            }}
          >
            Half speed
          </button>
          <a href={url} target="_blank" rel="noreferrer">{clip.by ?? "YouTube"}</a>
        </figcaption>
      )}
    </figure>
  );
}
