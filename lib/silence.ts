/* Finds the talking parts of a recording, in seconds, between `from` and `to`. */
export function talking(data: Float32Array, rate: number, from: number, to: number) {
  const step = Math.round(rate * 0.01), loud: number[] = [];
  for (let i = Math.floor(from * rate); i < Math.min(data.length, to * rate); i += step) {
    let sum = 0;
    for (let j = i; j < i + step && j < data.length; j++) sum += data[j] * data[j];
    loud.push(Math.sqrt(sum / step));
  }
  const floor = Math.max(0.006, loud.reduce((a, b) => Math.max(a, b), 0) * 0.06);
  const parts: [number, number][] = [];
  loud.forEach((v, i) => {
    if (v < floor) return;
    // a little breathing room keeps soft word starts and endings
    const a = Math.max(from, from + i * 0.01 - 0.05), b = Math.min(to, from + (i + 1) * 0.01 + 0.09);
    const last = parts[parts.length - 1];
    if (last && a - last[1] < 0.2) last[1] = b; else parts.push([a, b]);
  });
  return parts;
}
