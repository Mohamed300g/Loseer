import { stretch } from "./pitch";
import { ALL_FORMATS, BlobSource, CanvasSink, Input, UrlSource, AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec } from "mediabunny";
import { draw, duration, frameKey, schedule, type Look, type Message } from "./story";
import type { SpeechClip } from "./tts";

const FPS = 20;
type Progress = (percent: number) => void;
export type ExportSettings = { video?: File | string;
  speed?: number;
  audioFile?: File | null;
  volume?: number;
  loopAudio?: boolean;
  speechClips?: SpeechClip[];
  voiceVolume?: number;
  timed?: ReturnType<typeof schedule>;
  end?: number;
  sfx?: { file: File; at: number; offset: number; dur: number; volume: number; rate?: number }[];
};

function setup(messages: Message[], shared: Look, speed = 1, speechClips: SpeechClip[] = [], timed?: ReturnType<typeof schedule>, until?: number) {
  const look: Look = { ...shared, video: null };
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = 1920;
  const x = canvas.getContext("2d")!;
  const msgs = timed ?? schedule(x, messages);
  const end = until ?? duration(msgs);
  // Groups identical neighbouring frames (at most one second each)
  const runs = (fps: number) => {
    const list: { at: number; count: number; key: string }[] = [];
    const totalFrames = Math.ceil((end / (1000 * speed)) * fps);
    for (let i = 0; i < totalFrames; i++) {
      // at is the story's own clock; output timestamps are shortened/lengthened by speed.
      const at = (i * 1000 * speed) / fps, key = frameKey(msgs, at, look), last = list[list.length - 1];
      if (last && last.key === key && last.count < fps) last.count++;
      else list.push({ at, count: 1, key });
    }
    return list;
  };
  return { look, canvas, end, speed, msgs, runs, render: (t: number) => draw(x, msgs, t, look), x };
}

// steps through the story frames, putting the matching background video frame in place first
async function* withVideo<T extends { at: number }>(list: T[], look: Look, speed: number, video?: File | string) {
  if (!video) { yield* list; return; }
  const input = new Input({ formats: ALL_FORMATS, source: typeof video === "string" ? new UrlSource(video) : new BlobSource(video) });
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) throw new Error("This browser can't read that background video. Try an MP4 (H.264).");
  const first = await track.getFirstTimestamp(), length = (await track.computeDuration()) - first;
  const frames = new CanvasSink(track, { poolSize: 2 }).canvasesAtTimestamps(list.map((r) => first + ((r.at / (1000 * speed)) % length)));
  let i = 0;
  for await (const frame of frames) {
    if (frame) look.video = frame.canvas;
    yield list[i++];
  }
}

function save(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

const png = (c: HTMLCanvasElement) => new Promise<Uint8Array<ArrayBuffer>>((ok, fail) =>
  c.toBlob(async (b) => (b ? ok(new Uint8Array(await b.arrayBuffer())) : fail(new Error("Could not create the PNG."))), "image/png"));

export async function saveStill(messages: Message[], look: Look, _progress?: Progress, settings: ExportSettings = {}) {
  const s = setup(messages, look, settings.speed ?? 1, [], settings.timed, settings.end);
  for await (const run of withVideo([{ at: s.end - 1 }], s.look, s.speed, settings.video)) s.render(run.at);
  save(new Blob([await png(s.canvas)], { type: "image/png" }), "textreel.png");
}

const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (const byte of data) c = TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/* Packs [value, byteCount] pairs */
function pack(fields: [number, number][], littleEndian = false) {
  const out = new Uint8Array(fields.reduce((s, f) => s + f[1], 0));
  let at = 0;
  for (const [value, size] of fields) {
    for (let i = 0; i < size; i++) out[at + (littleEndian ? i : size - 1 - i)] = (value >>> (8 * i)) & 255;
    at += size;
  }
  return out;
}
function join(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
export async function saveFrames(messages: Message[], look: Look, progress: Progress, settings: ExportSettings = {}) {
  const speed = settings.speed ?? 1;
  const s = setup(messages, look, speed, [], settings.timed, settings.end);
  const total = Math.ceil((s.end / (1000 * speed)) * FPS);
  const files: Uint8Array<ArrayBuffer>[] = [], index: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0, i = 0;
  const runs = s.runs(FPS), queue: [{ at: number; count: number }, ReturnType<typeof png>][] = [];
  const store = async () => {
    const [run, image] = queue.shift()!;
    const data = await image;
    for (let n = 0; n < run.count; n++, i++) {
    const name = new TextEncoder().encode(`frame_${String(i).padStart(5, "0")}.png`);
    // shared zip fields: version, flags, method (stored), time, date, crc, sizes, name and extra length
    const info: [number, number][] = [[20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
    const local = join([pack([[0x04034b50, 4], ...info], true), name, data]);
    index.push(join([pack([[0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]], true), name]));
    files.push(local);
    offset += local.length;
    }
    progress(Math.round((100 * i) / total));
  };
  for await (const run of withVideo(runs, s.look, speed, settings.video)) {
    s.render(run.at); queue.push([run, png(s.canvas)]);
    if (queue.length >= 4) await store();
  }
  while (queue.length) await store();
  const size = index.reduce((n, p) => n + p.length, 0);
  const end = pack([[0x06054b50, 4], [0, 4], [total, 2], [total, 2], [size, 4], [offset, 4], [0, 2]], true);
  save(new Blob([...files, ...index, end], { type: "application/zip" }), `textreel-frames-${FPS}fps.zip`);
}

/* Mixes a soundtrack and per-message AI voice clips into one audio track. */
async function prepareAudio(
  file: File | null,
  speed: number,
  durationSeconds: number,
  volume: number,
  loop: boolean,
  speechClips: SpeechClip[],
  scheduledMessages: ReturnType<typeof schedule>,
  voiceVolume: number,
  sfx: { file: File; at: number; offset: number; dur: number; volume: number; rate?: number }[],
) {
  let decoded: AudioBuffer | null = null;
  if (file) {
    const decoder = new AudioContext();
    try {
      decoded = await decoder.decodeAudioData(await file.arrayBuffer());
    } finally {
      await decoder.close();
    }
  }

  const sampleRate = decoded?.sampleRate ?? (sfx.length ? 48_000 : 24_000);
  const frames = Math.max(1, Math.ceil(durationSeconds * sampleRate));
  const channels = Math.max(2, Math.min(2, decoded?.numberOfChannels ?? 1));
  const offline = new OfflineAudioContext(channels, frames, sampleRate);

  // speed must change tempo only: playbackRate would raise the pitch too, unlike the preview
  const paced = (audio: AudioBuffer, tempo: number, from = 0, seconds = audio.duration) => {
    const rate = audio.sampleRate, start = Math.round(from * rate), end = Math.min(audio.length, Math.round((from + seconds) * rate));
    let data = Array.from({ length: audio.numberOfChannels }, (_, c) => audio.getChannelData(c).slice(start, end));
    if (Math.abs(tempo - 1) > 0.001 && end > start) data = stretch(data, 1 / tempo, rate);
    const result = offline.createBuffer(data.length, Math.max(1, data[0].length), rate);
    data.forEach((c, n) => result.copyToChannel(c as Float32Array<ArrayBuffer>, n));
    return result;
  };

  if (decoded) {
    const source = offline.createBufferSource();
    source.buffer = paced(decoded, speed);
    source.loop = loop;
    const gain = offline.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume));
    source.connect(gain);
    gain.connect(offline.destination);
    source.start(0);
  }

  const speechGain = offline.createGain();
  speechGain.gain.value = Math.max(0, Math.min(1, voiceVolume));
  speechGain.connect(offline.destination);
  for (const clip of speechClips) {
    const message = scheduledMessages[clip.messageIndex];
    if (!message || !clip.samples.length) continue;
    const buffer = offline.createBuffer(1, clip.samples.length, clip.sampleRate);
    buffer.copyToChannel(clip.samples as Float32Array<ArrayBuffer>, 0);
    const source = offline.createBufferSource();
    source.buffer = paced(buffer, speed);
    source.connect(speechGain);
    source.start(Math.max(0, message.at / (1000 * speed)));
  }

  for (const sound of sfx) {
    const source = offline.createBufferSource();
    const whole = await offline.decodeAudioData(await sound.file.arrayBuffer()), rate = sound.rate ?? 1;
    source.buffer = paced(whole, speed * rate, sound.offset * rate, sound.dur * rate);
    const level = offline.createGain();
    level.gain.value = sound.volume;
    source.connect(level);
    level.connect(offline.destination);
    source.start(sound.at / speed);
  }

  return offline.startRendering();
}

export async function saveVideo(messages: Message[], look: Look, progress: Progress, settings: ExportSettings = {}) {
  const speed = settings.speed ?? 1;
  const speechClips = settings.speechClips ?? [];
  const s = setup(messages, look, speed, speechClips, settings.timed, settings.end);
  const clear = look.bg === "clear";
  const size = { width: 1080, height: 1920 };
  let codec = !clear && typeof VideoEncoder !== "undefined"
    ? await getFirstEncodableVideoCodec(["avc"], size)
    : null;
  let useMp4 = !!codec;
  if (!codec) codec = await getFirstEncodableVideoCodec(["vp9", "vp8"], size);
  if (!codec) throw new Error("This browser cannot make videos. Try an up to date Chrome or Edge.");

  const target = new BufferTarget();
  let outputFormat = useMp4 ? new Mp4OutputFormat() : new WebMOutputFormat();
  let audioSource: AudioBufferSource | null = null;
  let renderedAudio: AudioBuffer | null = null;
  if (settings.audioFile || speechClips.length || settings.sfx?.length) {
    renderedAudio = await prepareAudio(
      settings.audioFile ?? null,
      speed,
      s.end / (1000 * speed),
      settings.volume ?? 0.8,
      settings.loopAudio ?? true,
      speechClips,
      s.msgs,
      settings.voiceVolume ?? 1,
      settings.sfx ?? [],
    );
    const audioOptions = {
      numberOfChannels: renderedAudio.numberOfChannels,
      sampleRate: renderedAudio.sampleRate,
      bitrate: 128_000,
    };
    let audioCodec = await getFirstEncodableAudioCodec([useMp4 ? "aac" : "opus"], audioOptions);
    // Some browsers can encode video as H.264 but cannot encode AAC. Fall back
    // to the widely supported WebM + VP9/Opus combination instead of failing.
    if (!audioCodec && useMp4) {
      codec = await getFirstEncodableVideoCodec(["vp9", "vp8"], size);
      if (!codec) throw new Error("This browser cannot encode the soundtrack. Try an up to date Chrome or Edge.");
      useMp4 = false;
      outputFormat = new WebMOutputFormat();
      audioCodec = await getFirstEncodableAudioCodec(["opus"], audioOptions);
    }
    if (!audioCodec) throw new Error("This browser cannot encode the soundtrack or AI voices. Try an up to date Chrome or Edge.");
    audioSource = new AudioBufferSource({ codec: audioCodec, bitrate: 128_000 });
  }

  const output = new Output({ format: outputFormat, target });
  const source = new CanvasSource(s.canvas, {
    codec, bitrate: 6_000_000, keyFrameInterval: 2, latencyMode: "realtime", alpha: clear ? "keep" : "discard",
  });
  output.addVideoTrack(source, { frameRate: 30 });
  if (audioSource) output.addAudioTrack(audioSource);

  await output.start();
  if (audioSource && renderedAudio) {
    await audioSource.add(renderedAudio);
    audioSource.close();
  }

  const runs = s.runs(30);
  let i = -1;
  for await (const run of withVideo(runs, s.look, speed, settings.video)) {
    i++;
    s.render(run.at);
    await source.add(run.at / (1000 * speed), run.count / 30);
    progress(Math.round((100 * (i + 1)) / runs.length));
  }
  await output.finalize();
  const ext = useMp4 ? "mp4" : "webm";
  save(new Blob([target.buffer!], { type: "video/" + ext }), (clear ? "textreel-transparent." : "textreel.") + ext);
}
