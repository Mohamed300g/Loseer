"use client";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Wand2, Ellipsis, Apple, ArrowDownToLine, ArrowUpFromLine, Ban, Bot, Camera, ChevronsUpDown, Ghost, GripHorizontal, Maximize2, MessageCircle, PanelTop, Phone, RotateCcw, Scissors, Signal, Smartphone, Trash2, X } from "lucide-react";
import ColorPicker from "./ColorPicker";
import { APPS, BACKGROUNDS, THEMES, type Cut, type Look, type OS } from "@/lib/story";
import type { Bar, Icons } from "@/lib/extras";

export function Pop({ x, y, close, children }: { x: number; y: number; close: () => void; children: ReactNode }) {
  return createPortal(<div className="clip-menu-back" onPointerDown={close}><div className="x-menu" style={{ left: Math.max(8, Math.min(x, innerWidth - 300)), top: Math.max(8, Math.min(y, innerHeight - 460)) }} onPointerDown={(e) => e.stopPropagation()}>{children}</div></div>, document.body);
}

// joins the nearest cut within a second, otherwise makes one there
export function withTransition(cuts: Cut[], style: string, t: number): Cut[] {
  let i = cuts.findIndex((c, k) => k > 0 && Math.abs(c.at - t) < 1), next = cuts;
  if (i < 0) {
    const at = Math.max(0.6, t);
    i = cuts.filter((c) => c.at <= at).length;
    next = [...cuts.slice(0, i), { ...cuts[i - 1], at }, ...cuts.slice(i)];
  }
  return next.map((c, k) => (k === i ? { ...c, tr: { style, dur: c.tr?.dur ?? 1.2 } } : c));
}

export function GuiTrack({ cuts, setCuts, look, zoom, total, razor, clock, remember }: { cuts: Cut[]; setCuts: (c: Cut[]) => void; look: Look; zoom: number; total: number; razor: boolean; clock: MutableRefObject<{ t: number }>; remember: () => void }) {
  const [open, setOpen] = useState<{ i: number; x: number; y: number } | null>(null);
  const cut = (t: number) => {
    const i = cuts.filter((c) => c.at <= t).length - 1;
    if (t - cuts[i].at < 0.1 || (cuts[i + 1] && cuts[i + 1].at - t < 0.1)) return;
    remember(); setCuts([...cuts.slice(0, i + 1), { ...cuts[i], at: t, tr: undefined }, ...cuts.slice(i + 1)]);
  };
  const c = open && cuts[open.i];
  const set = (patch: Partial<Cut>) => { remember(); setCuts(cuts.map((v, i) => (i === open!.i ? { ...v, ...patch } : v))); };
  const os = c?.os ?? look.os, app = c?.app ?? look.app;
  const opts = (label: string, cur: string, list: [string, ReactNode, string][], pick: (k: string) => void) => <div className="gp-row" role="group" aria-label={label}><span>{label}</span><div>{list.map(([k, icon, n]) => <button key={k} title={n} aria-label={n} aria-pressed={cur === k} onClick={() => pick(k)}>{icon}</button>)}</div></div>;
  const theme = THEMES[app][os][c?.theme ?? 0];
  const timeOf = (e: { clientX: number; currentTarget: Element }) => (e.clientX - e.currentTarget.closest(".tl-track")!.getBoundingClientRect().left) / zoom;
  const grab = useRef(0);
  const change = (i: number, patch: Partial<Cut>) => setCuts(cuts.map((v, k) => (k === i ? { ...v, ...patch } : v)));
  const drag = (i: number, edge: boolean) => ({
    onPointerDown: (e: React.PointerEvent) => { if (e.button !== 0) return; e.stopPropagation(); remember(); grab.current = timeOf(e) - cuts[i].at; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const t = timeOf(e);
      if (edge) change(i, { tr: { ...cuts[i].tr!, dur: Math.max(0.4, Math.min(4, Math.abs(t - cuts[i].at) * 2)) } });
      else change(i, { at: Math.max(cuts[i - 1].at + 0.1, Math.min((cuts[i + 1]?.at ?? total) - 0.1, t - grab.current)) });
    },
  });
  return <div className="tl-track tl-gui" onPointerDown={(e) => e.stopPropagation()} onDragOver={(e) => e.preventDefault()}
    onDrop={(e) => { e.preventDefault(); const style = e.dataTransfer.getData("tr"); if (!style) return; remember(); setCuts(withTransition(cuts, style, timeOf(e))); }}>
    {cuts.map((v, i) => v.tr && i > 0 && <div key={`t${i}`} className="clip clip-tr" title="Drag to move, drag an edge to change length" style={{ left: (v.at - v.tr.dur / 2) * zoom, width: v.tr.dur * zoom }} {...drag(i, false)}>
      <i className="grip grip-left" {...drag(i, true)} /><span><Wand2 size={12} />Sand snap</span>
      <button aria-label="Remove transition" onPointerDown={(e) => e.stopPropagation()} onClick={() => { remember(); change(i, { tr: undefined }); }}>×</button><i className="grip grip-right" {...drag(i, true)} /></div>)}
    {cuts.map((v, i) => <div key={i} className={`clip clip-gui ${open?.i === i ? "picked" : ""}`} style={{ left: v.at * zoom, width: Math.max(10, ((cuts[i + 1]?.at ?? total) - v.at) * zoom - 2) }}
      onClick={(e) => { if (razor) cut((e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left) / zoom); else setOpen({ i, x: e.clientX, y: e.clientY }); }}>
      {i > 0 && <i className="grip grip-left" onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); remember(); e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const t = (e.clientX - e.currentTarget.closest(".tl-track")!.getBoundingClientRect().left) / zoom; setCuts(cuts.map((o, k) => (k === i ? { ...o, at: Math.max(cuts[i - 1].at + 0.1, Math.min((cuts[i + 1]?.at ?? total) - 0.1, t)) } : o))); }} />}
      <span><Smartphone size={12} />{APPS[v.app ?? look.app]}</span></div>)}
    {open && c && <Float x={open.x} y={open.y} title={`Chat window ${cuts.length > 1 ? open.i + 1 : ""}`} close={() => setOpen(null)}>
      {opts("Phone", os, [["iphone", <Apple key="a" size={16} />, "iPhone"], ["android", <Bot key="b" size={16} />, "Android"]], (v) => set({ os: v as OS, theme: 0, colors: undefined }))}
      {opts("App", app, ([["messages", MessageCircle], ["whatsapp", Phone], ["instagram", Camera], ["snapchat", Ghost]] as const).map(([k, I]) => [k, <I key={k} size={16} />, APPS[k]]), (v) => set({ app: v as Look["app"], theme: 0, colors: undefined }))}
      {opts("Theme", String(c.theme ?? ""), THEMES[app][os].map((t, i) => [String(i), <i key={i} className="gp-dot" style={{ background: `linear-gradient(135deg, ${t.chat} 50%, ${t.p2} 50%)` }} />, t.label]), (v) => set({ theme: +v, colors: undefined }))}
      {opts("Entrance", c.gui ?? look.gui ?? "none", [["none", <Ban key="n" size={16} />, "No animation"], ["down", <ArrowDownToLine key="d" size={16} />, "Slide down"], ["up", <ArrowUpFromLine key="u" size={16} />, "Slide up"], ["pop", <Maximize2 key="p" size={16} />, "Pop"], ["grow", <ChevronsUpDown key="g" size={16} />, "Grow smoothly"]], (v) => set({ gui: v }))}
      {opts("Backdrop", c.bg ?? look.bg, Object.entries(BACKGROUNDS).map(([k, n]) => [k, <i key={k} className={`background-swatch background-${k} gp-dot`} />, n]), (v) => set({ bg: v as Look["bg"] }))}
      <div className="gp-row"><span>Show</span><div>{([["header", PanelTop, "Profile header"], ["bar", Signal, "Status bar"]] as const).map(([k, I, n]) => { const on = c[k] ?? (k === "header" ? look.header !== false : !!look.bar?.show); return <button key={k} title={n} aria-label={n} aria-pressed={on} onClick={() => set({ [k]: !on })}><I size={16} /></button>; })}</div></div>
      <div className="gp-row"><span>Typing dots</span><div><button title="Show typing dots in this part" aria-pressed={c.dots !== false} onClick={() => set({ dots: c.dots === false })}><Ellipsis size={16} /></button></div></div>
      <div className="gp-row"><span>Colors</span><div>{([["chat", "Chat background"], ["head", "Header"], ["control", "Header icons"], ["p1", "Other bubble"], ["p2", "My bubble"]] as const).map(([k, n]) => <input key={k} type="color" title={n} aria-label={n} value={c.colors?.[k] ?? theme[k]} onChange={(e) => set({ colors: { ...c.colors, [k]: e.target.value } })} />)}</div></div>
      <footer>
        <button title="Cut at playhead" onClick={() => { cut(clock.current.t); setOpen(null); }}><Scissors size={15} />Cut</button>
        <button title="Reset this part" onClick={() => set({ os: undefined, app: undefined, theme: undefined, colors: undefined, gui: undefined, bg: undefined, header: undefined, bar: undefined })}><RotateCcw size={15} />Reset</button>
        {open.i > 0 && <button title="Delete this cut" onClick={() => { remember(); setCuts(cuts.filter((_, i) => i !== open.i)); setOpen(null); }}><Trash2 size={15} />Delete</button>}
      </footer>
    </Float>}
  </div>;
}

// a small window that never blocks the preview; drag it by its title
function Float({ x, y, title, close, children }: { x: number; y: number; title: string; close: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), grab = useRef<{ x: number; y: number } | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const clamp = (a: number, b: number) => ({ x: Math.max(8, Math.min(a, innerWidth - box.current!.offsetWidth - 8)), y: Math.max(8, Math.min(b, innerHeight - box.current!.offsetHeight - 8)) });
  useLayoutEffect(() => { setPos(clamp(x - box.current!.offsetWidth / 2, y - box.current!.offsetHeight - 24)); }, []);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, [close]);
  return createPortal(<div ref={box} className="gp" role="dialog" aria-label={title} style={pos ? { left: pos.x, top: pos.y } : { visibility: "hidden" }}>
    <header onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX - pos!.x, y: e.clientY - pos!.y }; }}
      onPointerMove={(e) => { if (grab.current) setPos(clamp(e.clientX - grab.current.x, e.clientY - grab.current.y)); }} onPointerUp={() => (grab.current = null)} onPointerCancel={() => (grab.current = null)}>
      <GripHorizontal size={14} /><strong>{title}</strong><button aria-label="Close" onClick={close}><X size={14} /></button></header>
    {children}
  </div>, document.body);
}

export function IconPop({ id, x, y, close, bar, setBar, icons, setIcons, badge, setBadge }: { id: string; x: number; y: number; close: () => void; bar: Bar; setBar: (b: Bar) => void; icons: Icons; setIcons: (v: Icons) => void; badge: string; setBadge: (v: string) => void }) {
  const set = (patch: Partial<Bar>) => setBar({ ...bar, ...patch });
  const icon = (patch: Icons[string]) => setIcons({ ...icons, [id]: { ...icons[id], ...patch } });
  const range = (key: "wifi" | "signal" | "battery", max: number) => <input type="range" min="0" max={max} value={bar[key]} aria-label={key} onChange={(e) => set({ [key]: +e.target.value })} />;
  const check = (key: "charging" | "percent", n: string) => <label className="nobreak"><input type="checkbox" checked={bar[key]} onChange={(e) => set({ [key]: e.target.checked })} />{n}</label>;
  const [h, m] = bar.time.split(":");
  return <Pop x={x} y={y} close={close}>
    {id === "time" ? <><strong>Time</strong><input type="time" value={m && +h < 24 ? `${h.padStart(2, "0")}:${m.slice(0, 2)}` : ""} onChange={(e) => { const [a, b] = e.target.value.split(":"); if (b) set({ time: `${+a}:${b}` }); }} /><input value={bar.time} aria-label="Time text" onChange={(e) => set({ time: e.target.value })} /></>
      : id === "wifi" ? <><strong>Wi-Fi: {bar.wifi}/3</strong>{range("wifi", 3)}</>
      : id === "signal" ? <><strong>Signal: {bar.signal}/4</strong>{range("signal", 4)}</>
      : id === "battery" ? <><strong>Battery: {bar.battery}%</strong>{range("battery", 100)}{check("charging", "Charging")}{check("percent", "Show percentage")}</>
      : <><strong>{id === "badge" ? "Badge" : id[0].toUpperCase() + id.slice(1) + " icon"}</strong>
        {id === "badge" && <input value={badge} aria-label="Badge text" onChange={(e) => setBadge(e.target.value)} />}
        <ColorPicker label="Color" value={icons[id]?.color ?? "#ffffff"} onChange={(color) => icon({ color })} />
        <ColorPicker label="Background" value={icons[id]?.bg ?? "#7c4dff"} onChange={(bg) => icon({ bg })} />
        <button onClick={() => { icon({ hide: true }); close(); }}>Hide</button></>}
  </Pop>;
}
