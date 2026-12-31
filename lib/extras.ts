import type { Zone } from "./story";
export type Letter = { c?: string; hl?: string; f?: string };
export type MsgStyle = { bg?: string[]; letters?: Record<number, Letter> };
// stored beside the word fonts under key -1, so it follows its message through reorder, copy, undo and save
export const styleOf = (fonts?: Record<number, string>): MsgStyle => (fonts?.[-1] ? JSON.parse(fonts[-1]) : {});

export const DEFAULT_BAR = { show: true, time: "9:41", wifi: 3, signal: 4, battery: 80, charging: false, percent: false, color: "", bg: "" };
export type Bar = typeof DEFAULT_BAR;
export type Icons = Record<string, { hide?: boolean; color?: string; bg?: string }>;
export const ICON_NAMES: Record<string, string> = { back: "Back arrow", camera: "Camera", call: "Call", more: "Menu dots", badge: "Notification badge" };

export function statusBar(x: CanvasRenderingContext2D, bar: Bar, android: boolean, top: number, ink: string, zones?: Zone[]) {
  for (const [id, a, w] of [["time", 42, 56], ...(android ? [["wifi", 350, 25], ["signal", 376, 19], ["battery", 397, 19]] : [["signal", 332, 21], ["wifi", 354, 25], ["battery", 383, 34]])] as [string, number, number][]) zones?.push({ key: "icon", id, x: a, y: top + 5, w, h: 23 });
  const c = bar.color || ink, y = top + 22;
  x.save(); x.fillStyle = x.strokeStyle = c;
  x.font = `${android ? 500 : 600} 15px -apple-system, Roboto, system-ui, sans-serif`; x.textAlign = "left";
  x.fillText(bar.time, 48, y, 210);
  const bars = (left: number) => {
    if (android) { // Pixel: solid triangle, filled from the left by strength
      const tri = (w: number) => { x.beginPath(); x.moveTo(left, y); x.lineTo(left + w, y); x.lineTo(left + w, y - w); x.fill(); };
      x.globalAlpha = 0.3; tri(13); x.globalAlpha = 1;
      if (bar.signal) tri((13 * bar.signal) / 4);
    } else for (let i = 0; i < 4; i++) { x.globalAlpha = i < bar.signal ? 1 : 0.3; x.beginPath(); x.roundRect(left + i * 4.8, y - 4 - i * 2.4, 3.2, 4 + i * 2.4, 1); x.fill(); }
    x.globalAlpha = 1;
  };
  const wifi = (cx: number) => {
    for (let i = 0; i < 3; i++) {
      x.globalAlpha = i < bar.wifi ? 1 : 0.3;
      const outer = 4.3 * (i + 1), inner = i ? 4.3 * i + 1.4 : 0;
      x.beginPath(); x.arc(cx, y, outer, -Math.PI * 0.75, -Math.PI * 0.25); x.arc(cx, y, inner, -Math.PI * 0.25, -Math.PI * 0.75, true); x.fill();
    }
    x.globalAlpha = 1;
  };
  const level = Math.max(0, Math.min(100, bar.battery)) / 100, fill = bar.charging ? "#30d158" : level <= 0.2 ? "#ff3b30" : c;
  const bolt = (cx: number, cy: number) => { x.fillStyle = bar.charging ? "#ffffff" : c; x.strokeStyle = "#0008"; x.lineWidth = 0.8; x.beginPath(); [[2, -7], [-4, 1], [0, 1], [-2, 7], [4, -1], [0, -1]].forEach(([a, b], i) => (i ? x.lineTo(cx + a, cy + b) : x.moveTo(cx + a, cy + b))); x.closePath(); x.fill(); x.stroke(); };
  if (android) {
    wifi(362); bars(378);
    x.fillStyle = c; x.globalAlpha = 0.35; x.fillRect(402, y - 13, 9, 13); x.fillRect(404.5, y - 15, 4, 2); x.globalAlpha = 1;
    x.fillStyle = fill; x.fillRect(402, y - 13 * level, 9, 13 * level);
    if (bar.charging) bolt(406.5, y - 6.5);
  } else {
    bars(334); wifi(366);
    x.strokeStyle = c; x.globalAlpha = 0.4; x.lineWidth = 1; x.beginPath(); x.roundRect(386, y - 12, 25, 12.5, 4); x.stroke();
    x.beginPath(); x.roundRect(412.5, y - 8, 1.8, 4.5, 1); x.fill(); x.globalAlpha = 1;
    x.fillStyle = fill; x.beginPath(); x.roundRect(388, y - 10, 21 * level, 8.5, 2.2); x.fill();
    if (bar.charging) bolt(398.5, y - 5.7);
  }
  if (bar.percent) { x.fillStyle = c; x.textAlign = "right"; x.font = "600 12px system-ui, sans-serif"; x.fillText(`${bar.battery}%`, android ? 351 : 328, y - 1); }
  x.restore();
}

/* Each app shows typing its own way. `on` runs 0→1 as the indicator arrives. */
export function typingIndicator(x: CanvasRenderingContext2D, o: { app: string; mine: boolean; y: number; color: string; dot: string; t: number; on: number; alpha: number; avatar: ImageBitmap | null; name: string }) {
  const { app, mine, y, t, on } = o, snap = app === "snapchat", insta = app === "instagram";
  if (o.alpha <= 0) return;
  x.save(); x.globalAlpha = o.alpha;
  const w = app === "whatsapp" ? 60 : 64, h = app === "whatsapp" ? 32 : 36;
  const left = mine ? 411 - w : insta || snap ? 86 : 49;
  const circle = (cx: number, cy: number, r: number, c: string) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
  const face = (cx: number, cy: number, r: number) => {
    x.save(); circle(cx, cy, r, "#8a8f98"); x.clip();
    if (o.avatar) { const s = Math.min(o.avatar.width, o.avatar.height); x.drawImage(o.avatar, (o.avatar.width - s) / 2, (o.avatar.height - s) / 2, s, s, cx - r, cy - r, r * 2, r * 2); }
    else { x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `600 ${r}px system-ui`; x.fillText(Array.from(o.name.trim())[0] ?? "", cx, cy + r * 0.35); }
    x.restore();
  };
  if (snap) { // the friend's face springs up from the corner, then sways and peeks while typing
    const spring = 1 + 2.7 * (on - 1) ** 3 + 1.7 * (on - 1) ** 2, cx = mine ? 411 - w - 24 : 57;
    x.save(); x.beginPath(); x.rect(0, y - 40, 462, 80); x.clip();
    x.translate(cx, y + 40); x.rotate(Math.sin(t / 260) * 0.12); x.translate(0, -22 * spring + Math.sin(t / 180) * 2.5);
    face(0, 0, 21);
    x.restore();
  }
  const pop = 0.6 + 0.4 * on, edge = mine ? left + w : left;
  x.translate(edge, y + h); x.scale(pop, pop); x.translate(-edge, -y - h);
  const fill = snap ? "#0eadff" : o.color;
  x.fillStyle = fill; x.beginPath(); x.roundRect(left, y, w, h, app === "whatsapp" ? 10 : h / 2); x.fill();
  if (app === "messages") { const d = mine ? -1 : 1, bx = mine ? left + w : left; circle(bx + 5 * d, y + h - 5, 7, fill); circle(bx - 3 * d, y + h + 3, 3.5, fill); }
  if (app === "whatsapp") { x.beginPath(); x.moveTo(edge + (mine ? -10 : 10), y); x.lineTo(edge + (mine ? 7 : -7), y); x.lineTo(edge, y + 11); x.fill(); }
  if (insta && !mine) face(62, y + h - 13, 13);
  for (let i = 0; i < 3; i++) {
    const wave = Math.max(0, Math.sin(t / 150 - i * 1.1)), cx = left + w / 2 + (i - 1) * 12;
    x.globalAlpha = o.alpha * (app === "messages" ? 0.3 + 0.6 * wave : snap ? 1 : 0.55 + 0.45 * wave);
    circle(cx, y + h / 2 - (app === "messages" ? 0 : wave * (snap ? 6 : 4)), app === "messages" ? 4.3 : app === "whatsapp" ? 3.3 : 3.8, snap ? "#fff" : o.dot);
  }
  x.restore();
}
