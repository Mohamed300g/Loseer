"use client";
import { useState, type PointerEvent as RP } from "react";
import { createPortal } from "react-dom";

const SWATCHES = ["#0a84ff", "#34c759", "#ff3b55", "#ff9f0a", "#ffd60a", "#7c4dff", "#ec4899", "#14b8a6", "#ffffff", "#e9e9eb", "#8e8e93", "#3a3a3c", "#1c1c1e", "#000000", "#005c4b", "#efeae2"];
function toHsv(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: v ? d / v : 0, v };
}
function toHex(h: number, s: number, v: number) {
  const f = (n: number) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0"); };
  return `#${f(5)}${f(3)}${f(1)}`;
}

export default function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [hsv, setHsv] = useState(() => toHsv(value));
  const [typed, setTyped] = useState<string | null>(null);
  const set = (next: typeof hsv) => { setHsv(next); setTyped(null); onChange(toHex(next.h, next.s, next.v)); };
  const use = (hex: string) => { setHsv(toHsv(hex)); onChange(hex); };
  const pick = (e: RP<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), c = (n: number) => Math.max(0, Math.min(1, n));
    set({ h: hsv.h, s: c((e.clientX - r.left) / r.width), v: 1 - c((e.clientY - r.top) / r.height) });
  };
  return (
    <>
      <button type="button" className="color-control" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHsv(toHsv(value)); setTyped(null); setAt({ x: r.left, y: Math.max(8, Math.min(r.bottom + 6, innerHeight - 320)) }); }}>
        <span>{label}</span><span className="color-picker-wrap"><code>{value.toUpperCase()}</code><span className="cp-chip" style={{ background: value }} /></span>
      </button>
      {at && createPortal(
        <div className="clip-menu-back" onPointerDown={() => setAt(null)} onKeyDown={(e) => { if (e.key === "Escape") setAt(null); }}>
          <div className="cp-pop" role="dialog" aria-label={label} style={{ left: at.x, top: at.y }} onPointerDown={(e) => e.stopPropagation()}>
            <div className="cp-sv" style={{ background: `linear-gradient(transparent, #000), linear-gradient(90deg, #fff, hsl(${hsv.h} 100% 50%))` }}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
              onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e); }}>
              <i style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: value }} />
            </div>
            <input className="cp-hue" type="range" min="0" max="359" value={hsv.h} aria-label="Hue" onChange={(e) => set({ ...hsv, h: +e.target.value })} />
            <div className="cp-sw">{SWATCHES.map((c) => <button key={c} type="button" style={{ background: c }} aria-label={c} onClick={() => { setTyped(null); use(c); }} />)}</div>
            <input className="cp-hex" value={typed ?? value.toUpperCase()} aria-label="Hex color" onChange={(e) => { setTyped(e.target.value); const h = "#" + e.target.value.replace("#", ""); if (/^#[0-9a-f]{6}$/i.test(h)) use(h.toLowerCase()); }} />
          </div>
        </div>, document.body)}
    </>
  );
}
