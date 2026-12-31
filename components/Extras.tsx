"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { put } from "@/lib/save";
import type { Colors } from "@/lib/story";
import ColorPicker from "./ColorPicker";
import { ICON_NAMES, styleOf, type Bar, type Icons, type Letter, type MsgStyle } from "@/lib/extras";

export function TopBarSettings({ bar, setBar, header, setHeader, icons, setIcons }: { bar: Bar; setBar: (b: Bar) => void; header: boolean; setHeader: (v: boolean) => void; icons: Icons; setIcons: (v: Icons) => void }) {
  const set = (patch: Partial<Bar>) => setBar({ ...bar, ...patch });
  const toggle = (label: string, on: boolean, change: (v: boolean) => void) => <label key={label} className="nobreak"><input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} />{label}</label>;
  const range = (label: string, key: "wifi" | "signal" | "battery", max: number) => <label className="x-row">{label}<input type="range" min="0" max={max} value={bar[key]} onChange={(e) => set({ [key]: +e.target.value })} /><b>{bar[key]}</b></label>;
  return (
    <fieldset className="setting-group">
      <legend>Top bar</legend>
      {toggle("Status bar", bar.show, (show) => set({ show }))}
      {bar.show && <>
        <label className="x-row">Time or text<input className="text-field" value={bar.time} onChange={(e) => set({ time: e.target.value })} /></label>
        {range("Wi-Fi", "wifi", 3)}{range("Signal", "signal", 4)}{range("Battery", "battery", 100)}
        {toggle("Charging", bar.charging, (charging) => set({ charging }))}
        {toggle("Battery percentage", bar.percent, (percent) => set({ percent }))}
        <ColorPicker label="Status icons and time" value={bar.color || "#ffffff"} onChange={(color) => set({ color })} />
        <ColorPicker label="Status bar background" value={bar.bg || "#000000"} onChange={(bg) => set({ bg })} />
        <button type="button" className="subtle-reset" onClick={() => set({ color: "", bg: "" })}>Match theme colors ↺</button>
      </>}
      {toggle("Profile header", header, setHeader)}
      {header && Object.entries(ICON_NAMES).map(([id, name]) => toggle(name, !icons[id]?.hide, (v) => setIcons({ ...icons, [id]: { ...icons[id], hide: !v } })))}
    </fieldset>
  );
}

export type Target = { x: number; y: number } & ({ icon: string } | { msg: number; range?: [number, number] });
type Props = { children?: React.ReactNode; target: Target; close: () => void; icons: Icons; setIcons: (v: Icons) => void; text: string; fonts?: Record<number, string>; bubble: string; onStyle: (s: MsgStyle) => void; loadFont: (f: string) => Promise<boolean> };
const FONTS = ["Default", "Poppins", "Montserrat", "Bangers", "Bebas Neue", "Pacifico", "Permanent Marker", "Lobster", "Press Start 2P", "Creepster", "Caveat", "Anton", "Georgia", "Impact", "Courier New"];

export function PreviewMenu({ target, close, icons, setIcons, text, fonts, bubble, onStyle, loadFont, children }: Props) {
  const letters = Array.from(text.replace(/\s+/g, ""));
  const [range, setRange] = useState<[number, number]>(("msg" in target && target.range) || [0, letters.length - 1]);
  const [end, setEnd] = useState("#ec4899");
  const [font, setFont] = useState("");
  const style = styleOf(fonts), a = Math.min(...range), b = Math.max(...range);
  const paint = (patch: (k: number) => Letter) => {
    const next = { ...style.letters };
    for (let i = a; i <= b; i++) next[i] = { ...next[i], ...patch(i - a) };
    onStyle({ ...style, letters: next });
  };
  const mix = (from: string, to: string, t: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(from.slice(i, i + 2), 16) * (1 - t) + parseInt(to.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  const apply = async (f: string) => { if (f && (f === "Default" || (await loadFont(f)))) paint(() => ({ f: f === "Default" ? undefined : f })); };
  const first = style.letters?.[a]?.c ?? "#ffffff", bg = style.bg ?? [bubble];
  let n = 0;
  return createPortal(
    <div className="clip-menu-back" onPointerDown={close} onContextMenu={(e) => { e.preventDefault(); close(); }}>
      <div className="x-menu" style={{ left: Math.max(8, Math.min(target.x, innerWidth - 300)), top: Math.max(8, Math.min(target.y, innerHeight - ("msg" in target || target.icon === "bar" ? 560 : 190))) }} onPointerDown={(e) => e.stopPropagation()}>
        {"icon" in target && target.icon === "bar" ? children : "icon" in target ? <>
          <strong>{ICON_NAMES[target.icon]}</strong>
          <ColorPicker label="Icon color" value={icons[target.icon]?.color ?? "#ffffff"} onChange={(color) => setIcons({ ...icons, [target.icon]: { ...icons[target.icon], color } })} />
          <ColorPicker label="Background color" value={icons[target.icon]?.bg ?? "#7c4dff"} onChange={(bg) => setIcons({ ...icons, [target.icon]: { ...icons[target.icon], bg } })} />
          <button onClick={() => { const next = { ...icons }; delete next[target.icon]; setIcons(next); }}>Reset colors</button>
          <button onClick={() => { setIcons({ ...icons, [target.icon]: { ...icons[target.icon], hide: true } }); close(); }}>Remove icon</button>
        </> : <>
          <strong>Bubble background</strong>
          <ColorPicker label={bg.length > 1 ? "Gradient start" : "Color"} value={bg[0]} onChange={(c) => onStyle({ ...style, bg: [c, ...bg.slice(1)] })} />
          {bg.length > 1 && <ColorPicker label="Gradient end" value={bg[1]} onChange={(c) => onStyle({ ...style, bg: [bg[0], c] })} />}
          <button onClick={() => onStyle({ ...style, bg: bg.length > 1 ? [bg[0]] : [bg[0], end] })}>{bg.length > 1 ? "Use one color" : "Make gradient"}</button>
          {letters.length > 0 && <>
            <strong>Letters (click one, Shift+click to extend)</strong>
            <div className="x-letters">
              {text.split(/\s+/).filter(Boolean).map((word, w) => <span key={w}>{Array.from(word).map((ch) => { const i = n++; return <button key={i} className={i >= a && i <= b ? "on" : ""} style={{ color: style.letters?.[i]?.c }} onPointerDown={(e) => setRange(e.shiftKey ? [range[0], i] : [i, i])} onPointerEnter={(e) => { if (e.buttons === 1) setRange((r) => [r[0], i]); }}>{ch}</button>; })}</span>)}
            </div>
            <button onClick={() => setRange([0, letters.length - 1])}>Select all letters</button>
            <ColorPicker label="Text color" value={first} onChange={(c) => paint(() => ({ c }))} />
            <ColorPicker label="Text gradient to" value={end} onChange={(to) => { setEnd(to); paint((k) => ({ c: mix(first, to, b > a ? k / (b - a) : 1) })); }} />
            <ColorPicker label="Behind letters" value={style.letters?.[a]?.hl ?? "#000000"} onChange={(hl) => paint(() => ({ hl }))} />
            <select value="" aria-label="Font" onChange={(e) => void apply(e.target.value)}><option value="" disabled>Font for selection…</option>{FONTS.map((f) => <option key={f}>{f}</option>)}</select>
            <input value={font} placeholder="Any Google font name, then Enter" onChange={(e) => setFont(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void apply(font.trim()); }} />
          </>}
          <label className="x-up">Upload a font file<input type="file" hidden accept=".ttf,.otf,.woff,.woff2" onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const name = file.name.replace(/\.\w+$/, "").replace(/["\\]/g, "");
            try { const data = await file.arrayBuffer(); document.fonts.add(await new FontFace(name, data).load()); void put(`font:${name}`, data); paint(() => ({ f: name })); }
            catch { alert("That font file could not be read."); }
          }} /></label>
          <button onClick={() => onStyle({})}>Reset this message</button>
        </>}
      </div>
    </div>, document.body);
}

export function ColorPanel({ colors, set }: { colors: Colors; set: (patch: Partial<Colors>) => void }) {
  const pick = (label: string, key: keyof Colors, fallback: string) => <ColorPicker key={key} label={label} value={colors[key] ?? fallback} onChange={(v) => set({ [key]: v })} />;
  const gradient = (key: "p1b" | "p2b" | "chatb") => <>
    <label className="nobreak"><input type="checkbox" checked={!!colors[key]} onChange={(e) => set({ [key]: e.target.checked ? "#ec4899" : undefined })} />Gradient</label>
    {colors[key] && pick("Gradient end", key, "#ec4899")}
  </>;
  return (
    <div className="color-control-list">
      {([["You", "p2", "p2b", "p2t"], ["Other", "p1", "p1b", "p1t"]] as const).map(([title, bubble, end, text]) => (
        <div className="x-group" key={title}><strong>{title}</strong>{pick("Bubble", bubble, "#000000")}{gradient(end)}{pick("Text", text, "#ffffff")}</div>
      ))}
      <div className="x-group"><strong>General</strong>{pick("Background", "chat", "#000000")}{gradient("chatb")}{pick("Header", "head", "#000000")}{pick("Header icons", "control", "#ffffff")}{pick("Header text", "ink", "#ffffff")}
        <button type="button" className="subtle-reset" onClick={() => set({ p1b: undefined, p2b: undefined, chatb: undefined, p1t: undefined, p2t: undefined, ink: undefined })}>Reset gradients and text ↺</button></div>
    </div>
  );
}
