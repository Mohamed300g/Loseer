"use client";
import { useEffect, useRef, type MutableRefObject } from "react";
import type { Clock } from "./Timeline";

const stamp = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type Props = { clock: MutableRefObject<Clock>; end: MutableRefObject<number>; playing: boolean; onToggle: () => void; onSeek: (s: number) => void };

export default function Player({ clock, end, playing, onToggle, onSeek }: Props) {
  const now = useRef<HTMLSpanElement>(null), total = useRef<HTMLSpanElement>(null), bar = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let frame = 0, idleTimer = 0, last = "";
    const tick = () => {
      const t = clock.current.t, d = Math.max(end.current, 0.01);
      const key = `${t} ${d}`;
      if (last !== key) {
        last = key;
        now.current!.textContent = stamp(t);
        total.current!.textContent = stamp(d);
        bar.current!.max = String(d);
        bar.current!.value = String(t);
        bar.current!.style.setProperty("--p", `${(t / d) * 100}%`);
      }
      if (clock.current.playing) frame = requestAnimationFrame(tick);
      else idleTimer = window.setTimeout(() => { frame = requestAnimationFrame(tick); }, 120);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); clearTimeout(idleTimer); };
  }, [clock, end]);
  return (
    <div className="player">
      <span className="player-now" ref={now} />
      <button type="button" className="player-btn" onClick={(e) => { e.currentTarget.blur(); onToggle(); }} aria-label={playing ? "Pause" : "Play"}>
        <svg viewBox="0 0 24 24" className={playing ? "is-playing" : ""} aria-hidden="true">
          <path className="ico-play" d="M8 5.5v13l11-6.500z" />
          <path className="ico-pause" d="M7 5.500h3.500v13H7zM13.500 5.500H17v13h-3.500z" />
        </svg>
      </button>
      <input ref={bar} type="range" min="0" step="0.01" defaultValue="0" aria-label="Seek" onChange={(e) => onSeek(+e.target.value)} />
      <span className="player-total" ref={total} />
    </div>
  );
}
