import { wav } from "./wav";

/* Makes audio `ratio` times as long without changing its pitch (WSOLA). Channels share grain positions so stereo stays in phase. */
export function stretch(channels: Float32Array[], ratio: number, rate: number) {
  const size = 4 * Math.round(rate * 0.012), hop = size / 4, reach = Math.round(rate * 0.008);
  const length = Math.max(1, Math.round(channels[0].length * ratio)), lead = size - hop;
  const out = channels.map(() => new Float32Array(length + 2 * size)), weight = new Float32Array(length + 2 * size);
  const guide = channels[0];
  for (let o = 0; o < length + lead; o += hop) {
    // `lead` starts the grains before the first sample, so the opening keeps full volume
    const ideal = Math.round((o - lead) / ratio);
    let best = 0, score = -Infinity;
    for (let d = -reach; d <= reach; d += 4) {
      let s = 0, power = 1e-9;
      for (let i = 0; i < lead; i += 4) { const v = guide[ideal + d + i] ?? 0; s += v * out[0][o + i]; power += v * v; }
      s /= Math.sqrt(power);
      if (s > score) { score = s; best = d; }
    }
    for (let i = 0; i < size; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
      channels.forEach((c, n) => { out[n][o + i] += (c[ideal + best + i] ?? 0) * w; });
      weight[o + i] += w;
    }
  }
  return out.map((c) => Float32Array.from({ length }, (_, i) => c[i + lead] / Math.max(weight[i + lead], 0.5)));
}

/* Changes pitch and keeps the length: stretch by the pitch ratio, then read it back that much faster. */
export async function shiftPitch(file: File, semitones: number) {
  const context = new AudioContext();
  const audio = await context.decodeAudioData(await file.arrayBuffer()).finally(() => context.close());
  const input = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) audio.getChannelData(c).forEach((v, i) => { input[i] += v / audio.numberOfChannels; });
  const ratio = 2 ** (semitones / 12), [out] = stretch([input], ratio, audio.sampleRate);
  const result = new Float32Array(input.length);
  for (let i = 0; i < result.length; i++) {
    const at = i * ratio, k = Math.floor(at), f = at - k;
    const sample = (j: number) => out[Math.min(j, out.length - 1)];
    result[i] = sample(k) * (1 - f) + sample(k + 1) * f;
  }
  return new File([wav(result, audio.sampleRate)], file.name, { type: "audio/wav" });
}
