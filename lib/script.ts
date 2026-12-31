// The script text is the only copy of the conversation: both editors read and write it.
import type { Side } from "./story";
export type Block = { p: Side; t: string };

export function blocksOf(script: string): Block[] {
  const out: Block[] = [];
  for (const line of script.split("\n")) {
    const m = line.match(/^\s*(?:p\s*([12])\s*[:\-]|(you|other)\s*:) ?(.*)$/i);
    if (m) out.push({ p: m[1] ? (Number(m[1]) as Side) : m[2].toLowerCase() === "you" ? 2 : 1, t: m[3] });
    else if (line.trim()) {
      const last = out[out.length - 1];
      if (last) last.t += " " + line.trim(); else out.push({ p: 1, t: line.trim() });
    }
  }
  return out;
}
export const toScript = (blocks: Block[]) => blocks.map((b) => `${b.p === 2 ? "You" : "Other"}: ${b.t}`).join("\n");
