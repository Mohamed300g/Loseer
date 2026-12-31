"use client";
import { createPortal } from "react-dom";
import Shortcuts from "./Shortcuts";
import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent as RP, type MutableRefObject, type CSSProperties } from "react";
import { AudioLines, Mic, MousePointer2, Music, Pause, Play, Plus, RotateCcw, Scissors, Trash2, Keyboard, Redo2, Undo2, Volume2, ZoomIn } from "lucide-react";

export type Sound = { id: number; name: string; file: File; url: string; at: number; offset: number; dur: number; full: number; volume: number; peaks: number[]; track: number; voice?: number; rate?: number; pitch?: number; orig?: File };
export type Seg = { at: number; end: number; track: number; rate?: number; typing?: number };
export type Row = { p: 1 | 2; text: string; segs: Seg[] };
export type Clock = { t: number; playing: boolean };
export type Pick = { kind: "msg"; i: number; s: number } | { kind: "sound"; id: number };
export const keyOf = (p: Pick) => (p.kind === "msg" ? `m${p.i}-${p.s}` : `s${p.id}`);
export type Change = { pick: Pick; at: number; len: number; track: number; offset: number };

export function peaksOf(samples: Float32Array, n = 160) {
  const step = Math.max(1, Math.floor(samples.length / n));
  return Array.from({ length: n }, (_, i) => {
    let m = 0;
    for (let j = i * step; j < (i + 1) * step && j < samples.length; j += 8) m = Math.max(m, Math.abs(samples[j]));
    return m;
  });
}
const code = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60, Math.floor((s % 1) * 30)].map((v) => String(v).padStart(2, "0")).join(":");

type Props = {
  rows: Row[]; sounds: Sound[]; clock: MutableRefObject<Clock>; playing: boolean; busy: boolean;
  vTracks: number; aTracks: number; picks: Pick[]; razor: boolean;
  setPicks: (p: Pick[]) => void; setRazor: (r: boolean) => void;
  onSeek: (s: number) => void; onToggle: () => void; onMove: (changes: Change[]) => void;
  onSound: (s: Sound) => void; onCut: (target: Pick, at: number) => void; onSplit: () => void; onDelete: () => void; onUndo: () => void; onRedo: () => void; onSpeed: (targets: Pick[], rate: number) => void; onPitch: (id: number, pitch: number) => void; onCopy: (changes: Change[]) => void; onTyping: (targets: Pick[], seconds: number) => void; onAddMessage: (p: 1 | 2, t: string, at: number, track: number) => void;
  shortcuts: Record<string, string[]>; setShortcuts: (k: Record<string, string[]>) => void;
  onAddTrack: (kind: "v" | "a") => void; onAddSound: (f: File) => void; onVoices: () => void; onTrim: () => void; trimming: boolean; canTrim: boolean; onReset: () => void; gui: (zoom: number, total: number, razor: boolean) => React.ReactNode;
};
type Item = Change & { key: string; video: boolean; full: number };
type Drag = { key: string; items: Item[]; mode: "move" | "left" | "right"; x: number; y: number; dt: number; shift: number; snap: number | null; moved: boolean; drop: boolean; copy: boolean };
type Box = { x0: number; y0: number; x1: number; y1: number; base: Pick[] };

function moved(c: Item, d: Drag): Item {
  if (d.mode === "move") return { ...c, at: Math.max(0, c.at + d.dt), track: c.track + (c.video === d.items[0].video ? d.shift : 0) };
  if (c.key !== d.key) return c;
  const audio = c.pick.kind === "sound";
  if (d.mode === "right") return { ...c, len: audio ? Math.max(0.1, Math.min(c.full - c.offset, c.len + d.dt)) : Math.max(0.2, c.len + d.dt) };
  const cut = audio ? Math.max(-c.offset, -c.at, Math.min(c.len - 0.1, d.dt)) : Math.max(-c.at, Math.min(c.len - 0.2, d.dt));
  return { ...c, at: c.at + cut, len: c.len - cut, offset: audio ? c.offset + cut : 0 };
}
export default function Timeline(p: Props) {
  const [zoom, setZoom] = useState(80);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [wipe, setWipe] = useState(false);
  useEffect(() => {
    if (!wipe) return;
    const timer = setTimeout(() => setWipe(false), 4000);
    return () => clearTimeout(timer);
  }, [wipe]);
  const [menu, setMenu] = useState<{ x: number; y: number; pick: Pick; open: "speed" | "pitch" | null } | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [add, setAdd] = useState<{ x: number; y: number; at: number; track: number; text: string } | null>(null);
  const [dots, setDots] = useState<{ key: string; value: number } | null>(null);
  const [dotSel, setDotSel] = useState<{ i: number; s: number } | null>(null);
  const removeDots = () => { if (dotSel) p.onTyping([{ kind: "msg", ...dotSel }], 0); setDotSel(null); };
  useEffect(() => {
    if (!dotSel) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); e.stopImmediatePropagation(); removeDots(); } };
    const away = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest(".clip-typing")) setDotSel(null); };
    addEventListener("keydown", key, true); addEventListener("pointerdown", away, true);
    return () => { removeEventListener("keydown", key, true); removeEventListener("pointerdown", away, true); };
  });
  const [height, setHeight] = useState<number | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const area = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null), time = useRef<HTMLElement>(null);
  // Build the clip indexes once per timeline data change. Previously clip() rebuilt
  // and searched the complete clip list for every rendered clip, which became O(n²).
  const allItems = useMemo<Item[]>(() => [
    ...p.rows.flatMap((r, i) => r.segs.map((v, s) => ({ pick: { kind: "msg" as const, i, s }, key: `m${i}-${s}`, at: v.at, len: v.end - v.at, track: v.track, offset: 0, full: 0, video: true }))),
    ...p.sounds.map((v) => ({ pick: { kind: "sound" as const, id: v.id }, key: `s${v.id}`, at: v.at, len: v.dur, track: v.track, offset: v.offset, full: v.full, video: false })),
  ], [p.rows, p.sounds]);
  const itemByKey = useMemo(() => new Map(allItems.map((item) => [item.key, item])), [allItems]);
  const videoItemsByTrack = useMemo(() => {
    const result = new Map<number, { r: Row; i: number; s: number; seg: Seg }[]>();
    p.rows.forEach((r, i) => r.segs.forEach((seg, s) => {
      const list = result.get(seg.track) ?? [];
      list.push({ r, i, s, seg });
      result.set(seg.track, list);
    }));
    return result;
  }, [p.rows]);
  const soundItemsByTrack = useMemo(() => {
    const result = new Map<number, Sound[]>();
    p.sounds.forEach((sound) => {
      const list = result.get(sound.track) ?? [];
      list.push(sound);
      result.set(sound.track, list);
    });
    return result;
  }, [p.sounds]);
  const total = useMemo(() => Math.max(10, ...allItems.map((item) => item.at + item.len)) + 2, [allItems]);
  const step = zoom > 100 ? 1 : zoom > 50 ? 2 : 5;

  // Animate smoothly only while playing. When paused, check occasionally instead
  // of keeping another permanent 60-FPS loop alive in the background.
  useEffect(() => {
    let frame = 0, idleTimer = 0, last = -1;
    const tick = () => {
      const t = p.clock.current.t, el = scroller.current;
      if (t !== last) {
        last = t;
        if (head.current) head.current.style.transform = `translateX(${t * zoom}px)`;
        if (time.current) time.current.textContent = code(t);
        if (el && p.clock.current.playing && (t * zoom > el.scrollLeft + el.clientWidth - 60 || t * zoom < el.scrollLeft)) el.scrollLeft = t * zoom - 60;
      }
      if (p.clock.current.playing) frame = requestAnimationFrame(tick);
      else idleTimer = window.setTimeout(() => { frame = requestAnimationFrame(tick); }, 120);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); clearTimeout(idleTimer); };
  }, [zoom, p.clock]);

  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  useEffect(() => {
    const el = scroller.current!;
    const wheel = (e: WheelEvent) => {
      if (e.shiftKey) return;
      e.preventDefault();
      const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 32 : 1);
      if (e.ctrlKey || e.metaKey) { el.scrollTop += d; return; } // up and down through the tracks
      if (!e.altKey) { el.scrollLeft += d; return; }
      const x = e.clientX - area.current!.getBoundingClientRect().left, old = zoomRef.current;
      const next = Math.max(20, Math.min(300, old * Math.exp(-d * 0.0015)));
      zoomRef.current = next; setZoom(next);
      requestAnimationFrame(() => { el.scrollLeft += (x / old) * (next - old); });
    };
    const alt = (e: KeyboardEvent) => { if (e.key === "Alt") e.preventDefault(); }; // keeps Alt from opening the browser menu
    el.addEventListener("wheel", wheel, { passive: false }); addEventListener("keyup", alt);
    return () => { el.removeEventListener("wheel", wheel); removeEventListener("keyup", alt); };
  }, []);
  const timeAt = (x: number) => Math.max(0, (x - area.current!.getBoundingClientRect().left) / zoom);
  const scrub = (e: RP) => {
    const el = scroller.current!, bounds = el.getBoundingClientRect();
    if (e.clientX > bounds.right - 30) el.scrollLeft += 14;
    if (e.clientX < bounds.left + 30) el.scrollLeft -= 14;

    // Move the playhead immediately on the pointer event. The background clock
    // updater intentionally sleeps while paused, which is too slow for scrubbing.
    const t = timeAt(e.clientX);
    if (head.current) head.current.style.transform = `translate3d(${t * zoom}px, 0, 0)`;
    if (time.current) time.current.textContent = code(t);
    p.onSeek(t);
  };
  const local = (e: RP) => { const r = area.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const autoScroll = (e: RP) => {
    const el = scroller.current!, r = el.getBoundingClientRect();
    if (e.clientY > r.bottom - 24) el.scrollTop += 10; else if (e.clientY < r.top + 56) el.scrollTop -= 10;
    if (e.clientX > r.right - 30) el.scrollLeft += 12; else if (e.clientX < r.left + 84) el.scrollLeft -= 12;
  };
  // rows stretch as the timeline is made taller
  const scale = height ? Math.max(1, Math.min(2, height / (34 + p.vTracks * 34 + p.aTracks * 52))) : 1;
  const H = 34 * scale, AH = 52 * scale;
  const resize = (e: RP<HTMLElement>) => {
    e.preventDefault();
    const start = scroller.current!.offsetHeight, y = e.clientY;
    const go = (m: PointerEvent) => setHeight(Math.max(70, Math.min(innerHeight - 330, start + y - m.clientY)));
    const stop = () => { removeEventListener("pointermove", go); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop); };
    addEventListener("pointermove", go); addEventListener("pointerup", stop); addEventListener("pointercancel", stop);
  };
  const transition = (i: number, s: number, seg: Seg) => {
    const key = `m${i}-${s}`, len = seg.end - seg.at, value = dots?.key === key ? dots.value : seg.typing ?? 0;
    if (!value) return null;
    const on = dotSel?.i === i && dotSel.s === s;
    return <b className={`clip-typing ${on ? "sel" : ""}`} style={{ width: value * zoom }} title="Typing dots: click to select, then press Delete"
      onPointerDown={(e) => { if (e.button !== 0 || p.razor) return; e.stopPropagation(); p.setPicks([]); setDotSel({ i, s }); }}>•••
      {on && <button aria-label="Remove typing dots" onPointerDown={(e) => e.stopPropagation()} onClick={removeDots}>×</button>}
      <i onPointerDown={(e) => { e.stopPropagation(); if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); setDots({ key, value }); }}
        onPointerMove={(e) => { if (dots?.key === key) setDots({ key, value: Math.max(0.2, Math.min(len - 0.1, (e.clientX - e.currentTarget.closest(".clip")!.getBoundingClientRect().left) / zoom)) }); }}
        onPointerUp={(e) => { e.stopPropagation(); if (dots?.key === key) p.onTyping([{ kind: "msg", i, s }], dots.value); setDots(null); }} />
    </b>;
  };
  const selected = new Set(p.picks.map(keyOf));
  const clip = (pick: Pick) => {
    const key = keyOf(pick), base = itemByKey.get(key)!;
    const tracks = base.video ? p.vTracks : p.aTracks;
    const live = drag?.items.find((c) => c.key === key);
    const now = live ? moved(live, drag!) : base;
    const lift = (base.video ? -1 : 1) * (now.track - base.track) * (base.video ? H : AH);
    const begin = (mode: Drag["mode"]) => (e: RP<HTMLElement>) => {
      if (e.button === 2) { e.stopPropagation(); if (!selected.has(key)) p.setPicks([pick]); return; }
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      if (p.razor) { p.onCut(pick, timeAt(e.clientX)); return; }
      e.currentTarget.setPointerCapture(e.pointerId);
      const was = selected.has(key);
      const picks = was ? p.picks : e.shiftKey ? [...p.picks, pick] : [pick];
      p.setPicks(picks);
      const set = new Set(picks.map(keyOf));
      const group = mode === "move" ? allItems.filter((c) => set.has(c.key)) : [base];
      // the dragged clip goes first: it decides which kind of track can change
      group.sort((a, b) => +(b.key === key) - +(a.key === key));
      setDrag({ key, items: group, mode, ...local(e), dt: 0, shift: 0, snap: null, moved: false, drop: was && e.shiftKey, copy: e.altKey && mode === "move" });
    };
    const move = (e: RP) => {
      if (!drag) return;
      autoScroll(e);
      const q = local(e), px = q.x - drag.x, py = q.y - drag.y;
      if (!drag.moved && Math.abs(px) < 3 && Math.abs(py) < 6) return;
      const same = drag.items.filter((c) => c.video === drag.items[0].video);
      const want = drag.mode === "move" ? Math.round(py / (base.video ? H : AH)) * (base.video ? -1 : 1) : 0;
      const shift = Math.max(-Math.min(...same.map((c) => c.track)), Math.min(tracks - 1 - Math.max(...same.map((c) => c.track)), want));
      let dt = px / zoom, snap: number | null = null;
      if (drag.mode === "move") dt = Math.max(dt, -Math.min(...drag.items.map((c) => c.at)));
      if (e.shiftKey) {
        const moving = new Set(drag.items.map((c) => c.key));
        const targets = [0, p.clock.current.t, ...allItems.filter((c) => !moving.has(c.key)).flatMap((c) => [c.at, c.at + c.len])];
        const edges = drag.mode === "move" ? drag.items.flatMap((c) => [c.at, c.at + c.len]) : [drag.mode === "left" ? base.at : base.at + base.len];
        let best = 14 / zoom, add = 0;
        for (const edge of edges) for (const t of targets) {
          const gap = t - (edge + dt);
          if (Math.abs(gap) < best) { best = Math.abs(gap); add = gap; snap = t; }
        }
        dt += add;
      }
      setDrag({ ...drag, dt, shift, snap, moved: true });
    };
    const end = (e: RP) => {
      if (!drag) return;
      setDrag(null);
      if (drag.moved) (drag.copy ? p.onCopy : p.onMove)(drag.items.map((c) => moved(c, drag)));
      else if (drag.drop) p.setPicks(p.picks.filter((v) => keyOf(v) !== key));
      else if (drag.mode === "move" && !e.shiftKey) p.setPicks([pick]);
    };
    const events = (mode: Drag["mode"]) => ({ onPointerDown: begin(mode), onPointerMove: move, onPointerUp: end, onPointerCancel: () => setDrag(null) });
    return {
      className: `clip ${selected.has(key) ? "picked" : ""} ${live && drag!.moved ? "lifted" : ""}`,
      style: { left: now.at * zoom, width: Math.max(10, now.len * zoom - 2), transform: `translateY(${lift}px)` },
      events: { "data-k": key, ...events("move"), onContextMenu: (e: { clientX: number; clientY: number }) => setMenu({ x: e.clientX, y: e.clientY, pick, open: null }) },
      ghost: live && drag!.copy && drag!.moved ? { left: base.at * zoom, width: Math.max(10, base.len * zoom - 2) } : null,
      grips: (["left", "right"] as const).map((k) => <i key={k} className={`grip grip-${k}`} {...events(k)} />),
    };
  };
  const boxMove = (e: RP) => {
    if (!box) return;
    autoScroll(e);
    const q = local(e), next = { ...box, x1: q.x, y1: q.y };
    const origin = area.current!.getBoundingClientRect();
    const hit = new Set(Array.from(area.current!.querySelectorAll<HTMLElement>("[data-k]")).filter((el) => {
      const r = el.getBoundingClientRect(), x = r.left - origin.left, y = r.top - origin.top;
      return x < Math.max(next.x0, next.x1) && x + r.width > Math.min(next.x0, next.x1) && y < Math.max(next.y0, next.y1) && y + r.height > Math.min(next.y0, next.y1);
    }).map((el) => el.dataset.k));
    setBox(next);
    p.setPicks([...box.base, ...allItems.filter((c) => hit.has(c.key) && !box.base.some((v) => keyOf(v) === c.key)).map((c) => c.pick)]);
  };
  const vs = Array.from({ length: p.vTracks }, (_, i) => p.vTracks - 1 - i), as = Array.from({ length: p.aTracks }, (_, i) => i);
  const only = p.picks.length === 1 ? p.picks[0] : null;
  const sound = only?.kind === "sound" ? p.sounds.find((s) => s.id === only.id) : undefined;

  return (
    <section className="tl" aria-label="Timeline">
      <div className="tl-bar">
        <button className="tl-play" onClick={p.onToggle} aria-label={p.playing ? "Pause" : "Play"} title="Space">{p.playing ? <Pause size={16} /> : <Play size={16} />}</button>
        <button className="tl-btn" aria-pressed={!p.razor} onClick={() => p.setRazor(false)} title="Select (V)"><MousePointer2 size={15} /></button>
        <button className="tl-btn" aria-pressed={p.razor} onClick={() => p.setRazor(true)} title="Cut tool (C)"><Scissors size={15} />Cut</button>
        <button className="tl-btn" onClick={p.onSplit} title="Cut at playhead (S)">Split</button>
        <button className="tl-btn" onClick={p.onDelete} disabled={!p.picks.length} title="Delete"><Trash2 size={15} /></button>
        <button className="tl-btn" onClick={p.onUndo} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={15} /></button>
        <button className="tl-btn" onClick={p.onRedo} title="Redo (Ctrl+Y)" aria-label="Redo"><Redo2 size={15} /></button>
        <button className="tl-btn" onClick={() => setKeysOpen(true)} title="Timeline shortcuts"><Keyboard size={15} />Shortcuts</button>
        <label className="tl-btn"><Music size={15} />Add audio<input type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onAddSound(f); e.target.value = ""; }} /></label>
        <button className="tl-btn" onClick={p.onVoices} disabled={p.busy}><Mic size={15} />{p.busy ? "Generating…" : "Voices"}</button>
        <button className="tl-btn" onClick={p.onTrim} disabled={!p.canTrim || p.trimming} title="Cut out silence from the selected audio, or all audio"><AudioLines size={15} />{p.trimming ? "Trimming…" : "Trim silence"}</button>
        <button className="tl-btn" onClick={() => p.onAddTrack("v")}><Plus size={14} />V</button>
        <button className="tl-btn" onClick={() => p.onAddTrack("a")}><Plus size={14} />A</button>
        <button className={`tl-btn tl-wipe ${wipe ? "armed" : ""}`} title="Clear all text" aria-live="polite"
          onClick={() => { if (wipe) p.onReset(); setWipe(!wipe); }}>
          <RotateCcw size={15} />{wipe ? "Remove all text? Click to confirm" : ""}
        </button>
        {sound && <span className="tl-tool"><Volume2 size={15} /><input type="range" min="0" max="1" step="0.05" value={sound.volume} aria-label="Clip volume" onChange={(e) => p.onSound({ ...sound, volume: +e.target.value })} /></span>}
        <span className="tl-tool tl-zoom"><ZoomIn size={15} /><input type="range" min="20" max="300" value={zoom} aria-label="Zoom" onChange={(e) => setZoom(+e.target.value)} /></span>
        <strong className="tl-code" ref={time} />
      </div>
      <div className="tl-resize" role="separator" aria-orientation="horizontal" aria-label="Resize timeline" title="Drag to resize, double-click to reset" onPointerDown={resize} onDoubleClick={() => setHeight(null)} />
      <div className="tl-grid" style={{ "--h": `${H}px`, "--ah": `${AH}px`, ...(height ? { height, maxHeight: height } : {}) } as CSSProperties} ref={scroller} onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
        onPointerDownCapture={(e) => {
          if (e.button !== 1) return;
          e.preventDefault(); e.stopPropagation();
          const el = e.currentTarget, x = e.clientX + el.scrollLeft, y = e.clientY + el.scrollTop;
          const go = (m: PointerEvent) => { el.scrollLeft = x - m.clientX; el.scrollTop = y - m.clientY; };
          const stop = () => { el.style.cursor = ""; removeEventListener("pointermove", go); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop); };
          el.style.cursor = "grabbing"; addEventListener("pointermove", go); addEventListener("pointerup", stop); addEventListener("pointercancel", stop);
        }} onContextMenu={(e) => e.preventDefault()}>
        <div className="tl-heads"><span />{vs.map((n) => <span key={`v${n}`}>V{n + 1}</span>)}<span className="gh">GUI</span>{as.map((n) => <span className="ah" key={`a${n}`}>A{n + 1}</span>)}</div>
        <div className="tl-scroll">
          <div ref={area} className={`tl-area ${p.razor ? "razor" : ""}`} style={{ width: total * zoom }} onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const q = local(e);
              setBox({ x0: q.x, y0: q.y, x1: q.x, y1: q.y, base: e.shiftKey ? p.picks : [] });
              if (!e.shiftKey) p.setPicks([]);
            }} onPointerMove={boxMove} onPointerUp={() => setBox(null)} onPointerCancel={() => setBox(null)}>
            <div className="tl-ruler" style={{ backgroundSize: `${zoom}px 7px` }}
              onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }}
              onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e); }}>
              {Array.from({ length: Math.ceil(total / step) }, (_, i) => <span key={i} style={{ left: i * step * zoom }}>{code(i * step).slice(3, 8)}</span>)}
            </div>
            {vs.map((n) => (
              <div className="tl-track" key={`v${n}`} onContextMenu={(e) => { if (e.target === e.currentTarget) setAdd({ x: e.clientX, y: e.clientY, at: timeAt(e.clientX), track: n, text: "" }); }}>
                {(videoItemsByTrack.get(n) ?? []).map(({ r, i, s, seg }) => {
                  const c = clip({ kind: "msg", i, s });
                  return <Fragment key={`${i}-${s}`}>{c.ghost && <div className={`clip ghost clip-p${r.p}`} style={c.ghost} />}<div className={`${c.className} clip-p${r.p}`} style={c.style} title={r.text} {...c.events}>{transition(i, s, seg)}<span>{r.text || "Image"}</span>{c.grips}</div></Fragment>;
                })}
              </div>
            ))}
            {p.gui(zoom, total, p.razor)}
            {as.map((n) => (
              <div className="tl-track tl-atrack" key={`a${n}`}>
                {(soundItemsByTrack.get(n) ?? []).map((s) => {
                  const c = clip({ kind: "sound", id: s.id });
                  const peaks = s.peaks.slice(Math.floor((s.offset / s.full) * s.peaks.length), Math.ceil(((s.offset + s.dur) / s.full) * s.peaks.length));
                  return <Fragment key={s.id}>{c.ghost && <div className="clip ghost clip-audio" style={c.ghost} />}<div className={`${c.className} clip-audio`} style={c.style} title={s.name} {...c.events}>
                    <svg className="wave" viewBox={`0 0 ${Math.max(1, peaks.length * 3)} 100`} preserveAspectRatio="none">{peaks.map((v, k) => <rect key={k} x={k * 3} y={50 - Math.max(3, v * 48)} width="1.6" height={Math.max(6, v * 96)} />)}</svg>
                    <span className="clip-name">{s.name}{s.rate && s.rate !== 1 ? ` · ${s.rate}×` : ""}{s.pitch ? ` · ${s.pitch > 0 ? "+" : ""}${s.pitch} st` : ""}</span>{c.grips}</div></Fragment>;
                })}
              </div>
            ))}
            <div className="tl-head" ref={head} />
            {drag?.snap != null && <div className="tl-snap" style={{ left: drag.snap * zoom }} />}
            {box && <div className="tl-box" style={{ left: Math.min(box.x0, box.x1), top: Math.min(box.y0, box.y1), width: Math.abs(box.x1 - box.x0), height: Math.abs(box.y1 - box.y0) }} />}
          </div>
        </div>
      </div>
      <p className="tl-hint">Drag empty space to box select · Right-click a clip for speed and pitch, or an empty V track to add a message · Ctrl+scroll moves between tracks · Alt+scroll zooms · Alt+drag duplicates</p>
      {keysOpen && <Shortcuts keys={p.shortcuts} setKeys={p.setShortcuts} close={() => setKeysOpen(false)} />}
      {add && createPortal(
        <div className="clip-menu-back" onPointerDown={() => setAdd(null)} onContextMenu={(e) => { e.preventDefault(); setAdd(null); }}>
          <div className="clip-menu add-menu" style={{ left: Math.min(add.x, innerWidth - 260), top: Math.min(add.y, innerHeight - 130) }} onPointerDown={(e) => e.stopPropagation()}>
            <input autoFocus value={add.text} placeholder="New message" aria-label="New message" onChange={(e) => setAdd({ ...add, text: e.target.value })} />
            {([[1, "Add from Other"], [2, "Add from Me"]] as const).map(([side, label]) => (
              <button key={side} disabled={!add.text.trim()} onClick={() => { p.onAddMessage(side, add.text.trim(), add.at, add.track); setAdd(null); }}>{label}</button>
            ))}
          </div>
        </div>, document.body)}
      {menu && createPortal(
        <div className="clip-menu-back" onPointerDown={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }}>
          <div className="clip-menu" style={{ left: Math.min(menu.x, innerWidth - 190), top: Math.max(8, Math.min(menu.y, innerHeight - (menu.open ? 360 : 90))) }} onPointerDown={(e) => e.stopPropagation()}>
            <button onClick={() => setMenu({ ...menu, open: "speed" })}>Speed ▸</button>
            {menu.pick.kind === "msg" && [["Add “…” transition", 1], ["Remove “…” transition", 0]].map(([label, secs]) => (
              <button key={label} onClick={() => { p.onTyping(p.picks.some((v) => keyOf(v) === keyOf(menu.pick)) ? p.picks.filter((v) => v.kind === "msg") : [menu.pick], Number(secs)); setMenu(null); }}>{label}</button>
            ))}
            {menu.pick.kind === "sound" && <button onClick={() => setMenu({ ...menu, open: "pitch" })}>Pitch ▸</button>}
            {menu.open === "speed" && [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map((r) => (
              <button key={r} onClick={() => { p.onSpeed(p.picks.some((v) => keyOf(v) === keyOf(menu.pick)) ? p.picks : [menu.pick], r); setMenu(null); }}>{r === 1 ? "1× normal" : `${r}×`}</button>
            ))}
            {menu.open === "pitch" && [12, 7, 5, 3, 0, -3, -5, -7, -12].map((n) => (
              <button key={n} onClick={() => { if (menu.pick.kind === "sound") p.onPitch(menu.pick.id, n); setMenu(null); }}>{n ? `${n > 0 ? "+" : ""}${n} semitones` : "Original pitch"}</button>
            ))}
          </div>
        </div>, document.body)}
    </section>
  );
}
