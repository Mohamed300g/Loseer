import { get, put } from "./save";
import { type SpeechAudio } from "./tts";

export type Engine = "local" | "eleven";
export type ElevenVoice = { voice_id: string; name: string; category?: string };
const explain = async (r: Response) => new Error((await r.json().catch(() => null))?.error ?? `Voice server error ${r.status}.`);

export async function elevenVoices(key: string): Promise<ElevenVoice[]> {
  const r = await fetch("/api/tts", { headers: { "xi-api-key": key } });
  if (!r.ok) throw await explain(r);
  // library ("professional") voices need a paid plan over the API, so they go last and are labelled
  const list: ElevenVoice[] = (await r.json()).voices;
  const paid = (v: ElevenVoice) => Number(v.category === "professional");
  return list.sort((a, b) => paid(a) - paid(b)).map((v) => (paid(v) ? { ...v, name: `${v.name} (may need paid plan)` } : v));
}

// the server does the generating; the browser only unpacks the finished audio
async function remote(engine: Engine, key: string, voice: string, text: string): Promise<SpeechAudio> {
  if (engine === "eleven" && (!key || !voice)) throw new Error("Add your ElevenLabs API key and pick both voices first.");
  for (let attempt = 0; ; attempt++) {
    const r = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json", ...(engine === "eleven" ? { "xi-api-key": key } : {}) }, body: JSON.stringify({ engine, voice, text }) });
    if (r.status === 429 && attempt < 3) { await new Promise((ok) => setTimeout(ok, 800 * 2 ** attempt)); continue; }
    if (!r.ok) throw await explain(r);
    const context = new AudioContext();
    try {
      const data = await context.decodeAudioData(await r.arrayBuffer());
      return { samples: data.getChannelData(0).slice(), sampleRate: data.sampleRate, duration: data.duration };
    } finally { await context.close(); }
  }
}

// every finished line is kept in the browser, so it is only ever generated (and paid for) once
export async function speech(engine: Engine, key: string, voice: string, text: string, onStatus?: (s: string) => void): Promise<SpeechAudio> {
  const id = `tts:${engine}:${voice}:${text}`;
  const saved = (await get(id).catch(() => undefined)) as SpeechAudio | undefined;
  if (saved) return saved;
  onStatus?.("Generating voice on the server…");
  const audio = await remote(engine, key, voice, text);
  void put(id, audio).catch(() => {});
  return audio;
}
