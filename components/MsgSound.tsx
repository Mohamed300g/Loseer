"use client";
import { useEffect, useState } from "react";
import { peaksOf, type Sound } from "./Timeline";
import { wav } from "@/lib/wav";

export type OneSound = { kind: "none" | "pop" | "ding" | "tap" | "custom"; volume: number; file?: File };
export type MsgSoundSet = { p1: OneSound; p2: OneSound };
export const DEFAULT_MSG_SOUND: MsgSoundSet = { p1: { kind: "none", volume: 0.8 }, p2: { kind: "none", volume: 0.8 } };
// older saves had one sound plus a "side" choice
export const upgradeSound = (v: any): MsgSoundSet => (v.p1 ? v : Object.fromEntries(["p1", "p2"].map((p) => [p, { kind: v.side === p || v.side === "both" ? v.kind : "none", volume: v.volume, file: v.file }])) as MsgSoundSet);
type Clip = Pick<Sound, "name" | "file" | "url" | "dur" | "peaks">;
const RATE = 44100;
// built-in sounds: [seconds, start pitch, end pitch, how fast it dies away]
const TONES = { pop: [0.14, 320, 900, 30], ding: [0.45, 1320, 1320, 9], tap: [0.07, 1800, 700, 70] };

export function useMsgSound({ kind, file }: OneSound) {
  const [clip, setClip] = useState<Clip | null>(null);
  useEffect(() => {
    let live = true, url = "";
    const done = (f: File, name: string, samples: Float32Array, dur: number) => {
      if (!live) return;
      url = URL.createObjectURL(f);
      setClip({ file: f, name, url, dur, peaks: peaksOf(samples, Math.max(12, Math.ceil(dur * 25))) });
    };
    setClip(null);
    if (kind === "custom") {
      if (file) void (async () => {
        const context = new AudioContext();
        try { const data = await context.decodeAudioData(await file.arrayBuffer()); done(file, file.name, data.getChannelData(0), data.duration); }
        catch { /* unreadable file: no sound */ }
        finally { await context.close(); }
      })();
    } else if (kind !== "none") {
      const [dur, from, to, decay] = TONES[kind];
      let phase = 0;
      const samples = Float32Array.from({ length: Math.round(dur * RATE) }, (_, i) => {
        const t = i / RATE;
        phase += (2 * Math.PI * (from + (to - from) * (t / dur))) / RATE;
        return Math.sin(phase) * Math.exp(-decay * t) * Math.min(1, t * 400) * 0.8;
      });
      done(new File([wav(samples, RATE)], `${kind}.wav`, { type: "audio/wav" }), `${kind} sound`, samples, dur);
    }
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [kind, file]);
  return clip;
}

export function MsgSoundPanel({ value, set, clips }: { value: MsgSoundSet; set: (v: MsgSoundSet) => void; clips: Record<"p1" | "p2", Clip | null> }) {
  return (
    <fieldset className="setting-group">
      <legend>Message sounds</legend>
      <p className="setting-description">Each side gets its own sound, played as its messages appear.</p>
      {([["p1", "Other"], ["p2", "You"]] as const).map(([p, title]) => {
        const one = value[p], clip = clips[p], change = (patch: Partial<OneSound>) => set({ ...value, [p]: { ...one, ...patch } });
        return <div className="x-group" key={p}><strong>{title}</strong>
          <label className="x-row">Sound<select className="text-field" value={one.kind} onChange={(e) => change({ kind: e.target.value as OneSound["kind"] })}>
            <option value="none">None</option><option value="pop">Pop</option><option value="ding">Ding</option><option value="tap">Tap</option>{one.file && <option value="custom">{one.file.name}</option>}</select></label>
          {one.kind !== "none" && <label className="x-row">Volume<input type="range" min="0" max="1" step="0.05" value={one.volume} onChange={(e) => change({ volume: +e.target.value })} /></label>}
          <button type="button" className="subtle-reset" disabled={!clip} onClick={() => { const a = new Audio(clip!.url); a.volume = one.volume; void a.play(); }}>▶ Test</button>
          <label className="secondary-button">Upload sound<input type="file" accept="audio/*" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) change({ kind: "custom", file }); e.target.value = ""; }} /></label>
        </div>;
      })}
    </fieldset>
  );
}
