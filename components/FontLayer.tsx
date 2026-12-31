"use client";
import { useEffect, useRef, useState, type PointerEvent as RP } from "react";
import type { Hit, Zone } from "@/lib/story";

const LOCAL = ["Default", "Georgia", "Impact", "Courier New"];

export async function loadFont(name: string) {
  if (LOCAL.includes(name)) return true;
  if ((await document.fonts.load(`17px "${name}"`)).length) return true;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, "+")}&display=swap`;
  const ok = await new Promise<boolean>((done) => { link.onload = () => done(true); link.onerror = () => done(false); document.head.appendChild(link); });
  if (ok && (await document.fonts.load(`17px "${name}"`)).length) return true;
  // not on Google Fonts: accept it if it is installed on this computer
  const x = document.createElement("canvas").getContext("2d")!;
  return ["monospace", "serif"].some((base) => {
    x.font = `72px ${base}`; const plain = x.measureText("mmwwiill123").width;
    x.font = `72px "${name}", ${base}`; return x.measureText("mmwwiill123").width !== plain;
  });
}

type Sel = { msg: number; from: number; to: number } | null;
type Props = {
  hits: Hit[]; zones: Zone[]; onFont: (msg: number, words: number[], font: string) => void; onPause: () => void;
  valueOf: (z: Zone) => string | null; onText: (z: Zone, value: string) => void; onAvatar: (f: File) => void; onReorder: (from: number, to: number) => void;
  onIcon: (id: string, x: number, y: number) => void;
  onSelect: (s: { msg: number; from: number; to: number } | null) => void;
  onDrag: (d: { from: number; over: number; y: number } | null) => void;
};
const place = (z: { x: number; y: number; w: number; h: number }) => ({ left: `${z.x / 4.62}%`, top: `${z.y / 8.22}%`, width: `${z.w / 4.62}%`, height: `${z.h / 8.22}%` });

export default function FontLayer({ hits, zones, onFont, onPause, valueOf, onText, onAvatar, onReorder, onDrag, onSelect, onIcon }: Props) {
  const [sel, setSel] = useState<Sel>(null);
  const [edit, setEdit] = useState<{ zone: Zone; value: string } | null>(null);
  const [drop, setDrop] = useState(false);
  const layer = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null);

  useEffect(() => onSelect(sel), [sel, onSelect]);
  const bubbles = zones.filter((z) => z.key === "msg");
  const startEdit = (zone: Zone) => { const value = valueOf(zone); if (value !== null) { onPause(); setSel(null); setEdit({ zone, value }); } };
  const commit = () => { if (edit) { onText(edit.zone, edit.value); setEdit(null); } };
  // a press that moves drags the message; a press that stays is a click
  const press = (e: RP, msg: number, click: () => void, word?: number) => {
    e.preventDefault(); e.stopPropagation();
    if (e.button !== 0) return;
    onPause();
    const startY = e.clientY, startX = e.clientX;
    let mode: "mark" | "move" | null = word === undefined ? "move" : null;
    let target: number | null = null, last = startY, frame = 0, end = word!;
    const slots = bubbles; // positions from before anything moved
    const update = () => {
      const box = layer.current!.getBoundingClientRect(), y = ((last - box.top) / box.height) * 822;
      target = slots.reduce((a, b) => (Math.abs(b.y + b.h / 2 - y) < Math.abs(a.y + a.h / 2 - y) ? b : a)).msg!;
      onDrag({ from: msg, over: target, y });
      frame = requestAnimationFrame(update); // follows zooming even when the mouse is still
    };
    const move = (m: PointerEvent) => {
      last = m.clientY;
      // sideways across words marks them, up or down moves the message
      if (!mode && Math.hypot(m.clientX - startX, last - startY) > 4) mode = Math.abs(m.clientX - startX) >= Math.abs(last - startY) ? "mark" : "move";
      if (mode === "mark") {
        const over = hits[Number((document.elementFromPoint(m.clientX, m.clientY) as HTMLElement | null)?.dataset.hit ?? -1)];
        if (over?.msg === msg) end = over.ch;
        setSel({ msg, from: word!, to: end });
      }
      if (mode !== "move") return;
      if (frame || Math.abs(last - startY) < 6 || !slots.length) return;
      setSel(null); setDrop(true);
      onDrag({ from: msg, over: msg, y: 0 + ((startY - layer.current!.getBoundingClientRect().top) / layer.current!.getBoundingClientRect().height) * 822 });
      frame = requestAnimationFrame(update);
    };
    const stop = (u: PointerEvent) => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop);
      cancelAnimationFrame(frame); setDrop(false);
      if (u.type === "pointercancel") { onDrag(null); return; }
      if (mode === "mark") { return; }
      if (target === null) click(); else { onDrag(null); if (target !== msg) onReorder(msg, target); }
    };
    addEventListener("pointermove", move); addEventListener("pointerup", stop); addEventListener("pointercancel", stop);
  };
  const chosen = (h: Hit) => !!sel && h.msg === sel.msg && h.ch >= Math.min(sel.from, sel.to) && h.ch <= Math.max(sel.from, sel.to);
    return (
    <div className="font-layer" ref={layer} onPointerDown={() => { setSel(null); }}>
      {zones.map((z, i) => (
        <b key={`z${i}`} className={`zone zone-${z.key}`} style={place(z)}
          data-tip={`Edit ${z.id ?? z.key}`} title={z.key === "icon" || z.key === "badge" ? undefined : z.key === "msg" ? "Drag to reorder, double-click to edit" : z.key === "avatar" ? "Change picture" : "Click to edit"}
          onPointerDown={(e) => { if (z.key === "msg") press(e, z.msg!, () => setSel(null)); else e.stopPropagation(); }}
          onClick={(e) => { if (z.key === "icon" || z.key === "badge") { onPause(); onIcon(z.id ?? "badge", e.clientX, e.clientY); } else if (z.key === "avatar") file.current!.click(); else if (z.key !== "msg") startEdit(z); }}
          onDoubleClick={() => { if (z.key === "msg") startEdit(z); }} />
      ))}
      {Object.values(hits.filter(chosen).reduce((o, h) => { const r = o[h.y]; o[h.y] = r ? { ...r, w: h.x + h.w - r.x } : h; return o; }, {} as Record<number, Hit>)).map((r) => <u key={r.y} className="mark" style={place(r)} />)}
      {hits.map((h, i) => (
        <i key={i} data-hit={i} style={place(h)}
          onPointerDown={(e) => { if (e.button !== 0) { e.stopPropagation(); return; } const extend = e.shiftKey && sel?.msg === h.msg; press(e, h.msg, () => setSel(extend ? { ...sel!, to: h.ch } : null), h.ch); }}
          onDoubleClick={() => { const z = bubbles.find((b) => b.msg === h.msg); if (z) startEdit(z); }} />
      ))}
      {edit && (
        <textarea className="zone-edit" autoFocus value={edit.value} rows={edit.zone.key === "msg" || edit.zone.key === "notice" ? 3 : 1}
          style={{ top: `${edit.zone.y / 8.22}%`, left: `${Math.min(edit.zone.x, 231) / 4.62}%` }}
          onPointerDown={(e) => e.stopPropagation()} onFocus={(e) => e.target.select()} onBlur={commit}
          onChange={(e) => setEdit({ ...edit, value: e.target.value.replace(/\n/g, " ") })}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } if (e.key === "Escape") setEdit(null); }} />
      )}
      <input ref={file} type="file" accept="image/*" hidden onClick={(e) => e.stopPropagation()} onChange={(e) => { const f = e.target.files?.[0]; if (f) onAvatar(f); e.target.value = ""; }} />
    </div>
  );
}
