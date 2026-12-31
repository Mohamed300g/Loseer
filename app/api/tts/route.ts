import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const maxDuration = 120;

const ELEVEN = "https://api.elevenlabs.io/v1";
const CACHE = path.join(process.cwd(), ".cache", "tts");
let kokoro: Promise<import("kokoro-js").KokoroTTS> | null = null;
let queue: Promise<unknown> = Promise.resolve(); // one line at a time keeps the server responsive

const fail = (error: string, status: number) => Response.json({ error }, { status });
const audio = (data: ArrayBuffer | Uint8Array, type: string) => new Response(data as BodyInit, { headers: { "Content-Type": type } });

// pass on what ElevenLabs actually said, not just a number
async function elevenError(r: Response) {
  const body = await r.json().catch(() => null);
  const message: string = body?.detail?.message ?? (typeof body?.detail === "string" ? body.detail : "");
  const hint = r.status === 402 ? " Pick a voice that isn't from the Voice Library, check your remaining credits, or upgrade your plan." : "";
  return fail(`ElevenLabs ${r.status}: ${message || "request failed."}${hint}`, r.status);
}

export async function GET(request: Request) {
  try {
    const r = await fetch(`${ELEVEN}/voices`, { headers: { "xi-api-key": request.headers.get("xi-api-key") ?? "" }, cache: "no-store" });
    return r.ok ? Response.json(await r.json()) : elevenError(r);
  } catch { return fail("The server could not reach ElevenLabs.", 502); }
}

async function local(text: string, voice: string) {
  const file = path.join(CACHE, `${createHash("sha256").update(`${voice}\n${text}`).digest("hex")}.wav`);
  const saved = await readFile(file).catch(() => null);
  if (saved) return new Uint8Array(saved);
  kokoro ??= import("kokoro-js").then(({ KokoroTTS }) => KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: (process.env.TTS_DTYPE as "fp32" | "q8") || "fp32", device: "cpu" }));
  kokoro.catch(() => { kokoro = null; });
  const engine = await kokoro;
  const job = queue.then(() => engine.generate(text, { voice: voice as "af_heart" }));
  queue = job.catch(() => {});
  const wav = new Uint8Array((await job).toWav());
  await mkdir(CACHE, { recursive: true }).then(() => writeFile(file, wav)).catch(() => {});
  return wav;
}

export async function POST(request: Request) {
  const { engine, voice, text } = await request.json().catch(() => ({}));
  if (typeof text !== "string" || !text.trim() || text.length > 2000 || typeof voice !== "string" || !/^\w+$/.test(voice)) return fail("Missing or invalid voice or text.", 400);
  try {
    if (engine !== "eleven") return audio(await local(text, voice), "audio/wav");
    const r = await fetch(`${ELEVEN}/text-to-speech/${voice}?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": request.headers.get("xi-api-key") ?? "", "Content-Type": "application/json" }, body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }) });
    return r.ok ? audio(await r.arrayBuffer(), "audio/mpeg") : elevenError(r);
  } catch (error) {
    console.error(error);
    return fail(`Voice generation failed on the server: ${error instanceof Error ? error.message : "unknown error"}`, 500);
  }
}
