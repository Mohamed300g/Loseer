"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export const ACTIONS: Record<string, string> = { play: "Play / pause", split: "Cut at playhead", razor: "Cut tool", select: "Select tool", delete: "Delete", undo: "Undo", redo: "Redo", copy: "Copy", paste: "Paste" };
export const DEFAULT_KEYS: Record<string, string[]> = { play: ["Space"], split: ["Ctrl+K", "S"], razor: ["C"], select: ["V"], delete: ["Delete", "Backspace"], undo: ["Ctrl+Z"], redo: ["Ctrl+Y", "Ctrl+Shift+Z"], copy: ["Ctrl+C"], paste: ["Ctrl+V"] };
export function comboOf(e: KeyboardEvent) {
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return "";
  const key = e.code === "Space" ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return `${e.ctrlKey || e.metaKey ? "Ctrl+" : ""}${e.altKey ? "Alt+" : ""}${e.shiftKey ? "Shift+" : ""}${key}`;
}

export default function Shortcuts({ keys, setKeys, close }: { keys: Record<string, string[]>; setKeys: (k: Record<string, string[]>) => void; close: () => void }) {
  // index -1 adds a second shortcut, any other replaces that one
  const [rec, setRec] = useState<{ id: string; index: number } | null>(null);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === "Escape") { if (rec) setRec(null); else close(); return; }
      const combo = comboOf(e);
      if (!rec || !combo) return;
      // a combination can only do one thing, so it is taken away from wherever it was
      const next = Object.fromEntries(Object.keys(ACTIONS).map((id) => [id, (keys[id] ?? []).map((k) => (k === combo ? "" : k))]));
      if (rec.index < 0) next[rec.id].push(combo); else next[rec.id][rec.index] = combo;
      setKeys(Object.fromEntries(Object.entries(next).map(([id, list]) => [id, list.filter(Boolean)])));
      setRec(null);
    };
    addEventListener("keydown", down, true);
    return () => removeEventListener("keydown", down, true);
  }, [rec, keys, setKeys, close]);
  return createPortal(
    <div className="sc-back" onPointerDown={close}>
      <div className="sc-box" role="dialog" aria-label="Timeline shortcuts" onPointerDown={(e) => e.stopPropagation()}>
        <header><strong>Timeline shortcuts</strong><button onClick={close} aria-label="Close">×</button></header>
        <p>Click a shortcut to replace it, × to remove it, + to add another.</p>
        {Object.entries(ACTIONS).map(([id, name]) => (
          <div className="sc-row" key={id}>
            <span>{name}</span>
            {(keys[id] ?? []).map((k, i) => (
              <span className="sc-key" key={k}>
                <button onClick={() => setRec({ id, index: i })}>{rec?.id === id && rec.index === i ? "Press keys…" : k}</button>
                <button aria-label={`Remove ${k}`} onClick={() => setKeys({ ...keys, [id]: keys[id].filter((v) => v !== k) })}>×</button>
              </span>
            ))}
            <button className="sc-add" onClick={() => setRec({ id, index: -1 })}>{rec?.id === id && rec.index < 0 ? "Press keys…" : "+"}</button>
          </div>
        ))}
        <button className="sc-reset" onClick={() => setKeys(DEFAULT_KEYS)}>Restore defaults</button>
      </div>
    </div>, document.body);
}
