import { typingIndicator, statusBar, styleOf, type Bar, type Icons } from "./extras";
export type Side = 1 | 2;
export type Message = { p: Side; t: string; image?: ImageBitmap; fonts?: Record<number, string>; typing?: boolean };
export type Piece = { s: string; word: number; font: string; w: number; start: number };
export type Hit = { msg: number; word: number; ch: number; x: number; y: number; w: number; h: number };
export type Timed = Message & { lines: Piece[][]; segs: number[][]; w: number; h: number; at: number; dots?: boolean; speechDuration?: number; imageW?: number; imageH?: number };
export const ANIMS = { pop: "Pop", down: "Slide down", up: "Slide up", sides: "Slide from sides", fade: "Fade", bounce: "Bounce", type: "Typewriter", none: "No animation" };
export const BACKGROUNDS = { night: "Pixel night", clear: "Chat only (transparent)", green: "Green screen", photo: "My image", video: "Video" };
export const APPS = { messages: "Messages", whatsapp: "WhatsApp", instagram: "Instagram", snapchat: "Snapchat" };
export type OS = "iphone" | "android";
export type Colors = { p1: string; p2: string; chat: string; head: string; control: string; p1b?: string; p2b?: string; p1t?: string; p2t?: string; chatb?: string; ink?: string };
type Theme = Colors & { label: string };
const th = (label: string, p1: string, p2: string, chat: string, head: string, control: string): Theme => ({ label, p1, p2, chat, head, control });
export const THEMES: Record<keyof typeof APPS, Record<OS, Theme[]>> = {
  messages: {
    iphone: [th("iMessage dark", "#262629", "#0a84ff", "#000000", "#161618", "#0a84ff"), th("iMessage light", "#e9e9eb", "#007aff", "#ffffff", "#f6f6f6", "#007aff"), th("SMS green", "#262629", "#30d158", "#000000", "#161618", "#0a84ff")],
    android: [th("Messages dark", "#303134", "#a8c7fa", "#131314", "#1e1f20", "#e3e3e3"), th("Messages light", "#eef0f4", "#0b57d0", "#ffffff", "#f8fafd", "#444746")],
  },
  whatsapp: {
    iphone: [th("Dark", "#1f2c34", "#005c4b", "#0b141a", "#171717", "#0a84ff"), th("Light", "#ffffff", "#dcf8c6", "#efe7de", "#f6f6f6", "#007aff")],
    android: [th("Dark", "#202c33", "#005c4b", "#0b141a", "#1f2c34", "#e9edef"), th("Light", "#ffffff", "#d9fdd3", "#efeae2", "#008069", "#ffffff")],
  },
  instagram: {
    iphone: [th("Dark", "#262626", "#3797f0", "#000000", "#000000", "#ffffff"), th("Light", "#efefef", "#3797f0", "#ffffff", "#ffffff", "#000000"), th("Love", "#262626", "#e1306c", "#12060c", "#12060c", "#ffffff")],
    android: [th("Dark", "#262626", "#3797f0", "#000000", "#000000", "#ffffff"), th("Light", "#efefef", "#3797f0", "#ffffff", "#ffffff", "#000000"), th("Love", "#262626", "#e1306c", "#12060c", "#12060c", "#ffffff")],
  },
  snapchat: {
    iphone: [th("Light", "#0eadff", "#f23c57", "#ffffff", "#ffffff", "#16181b"), th("Dark", "#0eadff", "#f23c57", "#121212", "#121212", "#ffffff")],
    android: [th("Light", "#0eadff", "#f23c57", "#ffffff", "#ffffff", "#16181b"), th("Dark", "#0eadff", "#f23c57", "#000000", "#000000", "#ffffff")],
  },
};
export type Texts = { status: string; date: string; notice: string; time: string };
export const DEFAULT_TEXTS: Texts = { status: "last seen today at 11:33 AM", date: "Today", notice: "Messages to this chat and calls are now secured with end-to-end encryption. Tap for more info.", time: "12:27 PM" };
export type Zone = { id?: string; key: "icon" | "name" | "status" | "badge" | "avatar" | "date" | "notice" | "time" | "msg"; msg?: number; x: number; y: number; w: number; h: number };
export const topInset = (app: keyof typeof APPS) => (app === "whatsapp" ? 100 : 0);
export type Cut = { at: number; os?: OS; app?: keyof typeof APPS; theme?: number; colors?: Partial<Colors>; gui?: string; bg?: keyof typeof BACKGROUNDS; header?: boolean; bar?: boolean; dots?: boolean; tr?: { style: string; dur: number } };
export function lookAt(l: Look, t: number): Look {
  const c = l.cuts?.filter((v) => v.at * 1000 <= t).pop();
  if (!c) return l;
  const os = c.os ?? l.os, app = c.app ?? l.app;
  const base = c.os || c.app || c.theme !== undefined ? THEMES[app][os][c.theme ?? 0] : l.colors;
  return { ...l, dots: c.dots, os, app, colors: { ...base, ...c.colors }, gui: c.gui ?? l.gui, bg: c.bg ?? l.bg, header: c.header ?? l.header, bar: l.bar && { ...l.bar, show: c.bar ?? l.bar.show } };
}
export type Look = { behind?: boolean; video?: CanvasImageSource | null; dots?: boolean; typingColors?: { bg?: string; dot?: string }; cuts?: Cut[]; gui?: string; bar?: Bar; header?: boolean; icons?: Icons; drag?: { from: number; over: number; y: number } | null; place?: (i: number, y: number) => number; app: keyof typeof APPS; os: OS; colors: Colors; texts: Texts; notificationText: string; resetLine: number; name: string; avatar: ImageBitmap | null; photo: ImageBitmap | null; anim: keyof typeof ANIMS; bg: keyof typeof BACKGROUNDS };

const FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';

// Canvas playback redraws the same text many times. Cache each measured piece's
// code points and prefixes so animation frames do not keep allocating arrays/strings.
type CachedPiece = { chars: string[]; prefixes: string[] };
const pieceCache = new WeakMap<Piece, CachedPiece>();
const messageLengthCache = new WeakMap<Timed, number>();
function cachedPiece(piece: Piece): CachedPiece {
  let cached = pieceCache.get(piece);
  if (!cached) {
    const chars = Array.from(piece.s), prefixes = [""];
    for (const char of chars) prefixes.push(prefixes[prefixes.length - 1] + char);
    cached = { chars, prefixes };
    pieceCache.set(piece, cached);
  }
  return cached;
}
function textLength(message: Timed) {
  let length = messageLengthCache.get(message);
  if (length === undefined) {
    length = message.lines.reduce((sum, line) => sum + line.reduce((count, piece) => count + cachedPiece(piece).chars.length, 0), 0);
    messageLengthCache.set(message, length);
  }
  return length;
}

export function parse(script: string, images: Record<string, ImageBitmap> = {}): Message[] {
  const out: Message[] = [];
  for (const raw of script.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(?:p\s*([12])\s*[:\-]|(you|other)\s*:)\s*(.*)$/i);
    if (m) {
      const p: Side = m[1] ? (Number(m[1]) as Side) : m[2].toLowerCase() === "you" ? 2 : 1;
      const imageMarker = m[3].match(/^\[image:([a-z0-9_-]+)\]$/i);
      if (imageMarker && images[imageMarker[1]]) out.push({ p, t: "", image: images[imageMarker[1]] });
      else if (m[3]) out.push({ p, t: m[3] });
    } else if (out.length) out[out.length - 1].t += " " + line;
    else return [];
  }
  return out;
}

function wrap(x: CanvasRenderingContext2D, message: Message, stamped: boolean) {
  if (message.image) {
    const scale = Math.min(300 / message.image.width, 270 / message.image.height, 1);
    const imageW = Math.max(1, Math.round(message.image.width * scale));
    const imageH = Math.max(1, Math.round(message.image.height * scale));
    // Image messages are the photo itself: no colored chat bubble or inner padding.
    return { lines: [], imageW, imageH, w: imageW, h: imageH };
  }
  const letters = styleOf(message.fonts).letters;
  const face = (word: number, f = message.fonts?.[word]) => { return "17px " + (f && f !== "Default" ? `"${f}", ` : "") + FONT; };
  const width = (str: string, word: number, start: number) => {
    x.font = face(word);
    if (!letters) return x.measureText(str).width;
    return Array.from(str).reduce((n, ch, j) => { x.font = face(word, letters[start + j]?.f ?? message.fonts?.[word]); return n + x.measureText(ch).width; }, 0);
  };
  let count = 0;
  x.font = "17px " + FONT;
  const space = x.measureText(" ").width;
  const lines: Piece[][] = [[]];
  let used = 0;
  message.t.split(/\s+/).filter(Boolean).forEach((word, index) => {
    let rest = word;
    while (rest) {
      let part = Array.from(rest);
      while (part.length > 1 && width(part.join(""), index, count) > 280) part = part.slice(0, -1);
      const str = part.join(""), w = width(str, index, count);
      if (used && used + space + w > 280) { lines.push([]); used = 0; }
      lines[lines.length - 1].push({ s: str, word: index, font: face(index), w, start: count });
      count += part.length;
      used += (used ? space : 0) + w;
      rest = rest.slice(str.length);
    }
  });
  const widest = Math.max(20, ...lines.map((l) => l.reduce((n, p) => n + p.w, 0) + space * Math.max(0, l.length - 1)));
  let w = widest + 32, h = lines.length * 24 + 18;
  if (stamped) {
    const last = lines[lines.length - 1], end = last.reduce((n, p) => n + p.w, 0) + space * Math.max(0, last.length - 1);
    if (end + 68 <= 280) w = Math.max(w, end + 100);
    else { h += 15; w = Math.max(w, 110); }
  }
  return { lines, w, h };
}

export type Plan = { at: number; end: number; track: number; rate?: number; typing?: number };
/* Default clips: messages arrive one after another and stay until their page is full.
   Anything the person edits on the timeline replaces the default for that message. */
export function layout(x: CanvasRenderingContext2D, list: Message[], voice: number[], resetLine: number, custom: Record<number, Plan[]>, app: keyof typeof APPS = "messages") {
  const capacity = resetLine <= 0 ? Infinity : Math.max(100, Math.min(577, resetLine - 213) - topInset(app));
  let at = 0.3, used = 0, page = 0, place = 0;
  const items = list.map((m, i) => {
    const size = wrap(x, m, app === "whatsapp"), h = size.h + 8;
    if (used && used + h > capacity) { page++; used = 0; place = 0; }
    const ty = m.typing ? 1 : 0;
    const item = { m, size, at, ty, page, track: place++ };
    used += h;
    at += ty + Math.max(Math.min(3.2, 0.7 + m.t.length * 0.04), voice[i] ? voice[i] + 0.28 : 0);
    return item;
  });
  const lastVoice = voice[list.length - 1] ?? 0;
  const finish = items.length ? items[items.length - 1].at + items[items.length - 1].ty + Math.max(2.5, lastVoice + 1.2) : 0;
  // Pages are already in chronological order. Precompute the next page's start
  // once instead of searching the full message list for every message (O(n²)).
  const pageEnds = new Map<number, number>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i], next = items[i + 1];
    pageEnds.set(item.page, next && next.page > item.page ? next.at : finish);
  }
  return items.map((it, i) => {
    const raw = custom[i] ?? [{ at: it.at, end: pageEnds.get(it.page) ?? finish, track: it.track }];
    const segs = raw.map((v) => ({ ...v, typing: Math.max(0, Math.min(v.typing ?? it.ty, v.end - v.at - 0.1)) }));
    const timed: Timed = { ...it.m, ...it.size, at: Math.min(...segs.map((v) => v.at + v.typing)) * 1000, segs: segs.map((v) => [(v.at + v.typing) * 1000, v.end * 1000, v.rate ?? 1, v.at * 1000]) };
    return { timed, segs };
  });
}
export function schedule(x: CanvasRenderingContext2D, list: Message[]): Timed[] {
  return layout(x, list, [], 680, {}).map((r) => r.timed);
}

export const duration = (msgs: Timed[]) => Math.max(0, ...msgs.flatMap((m) => m.segs.map((v) => v[1])));
const startOf = (m: Timed, t: number) => m.segs.find((v) => t >= v[0] && t < v[1])?.[0];
const rateOf = (m: Timed, t: number) => m.segs.find((v) => t >= v[0] && t < v[1])?.[2] ?? 1;

/* Frames with the same key look identical, so exports only render them once */
const typingAt = (msgs: Timed[], t: number) => msgs.find((m) => m.segs.some((v) => t >= v[3] && t < v[0]));
const seg = (m: Timed, t: number) => m.segs.find((v) => t >= v[0] && t < v[1]);
export function frameKey(msgs: Timed[], t: number, look: Look) {
  const part = look.cuts?.filter((v) => v.at * 1000 <= t) ?? [];
  look = lookAt(look, t);
  if (typingAt(msgs, t) || (part.length > 1 && t - part[part.length - 1].at * 1000 < 600) || inTr(look.cuts, t) > 0) return "typing " + t;
  const length = { pop: 230, down: 360, up: 360, sides: 360, fade: 510, bounce: 560, type: 1200, none: look.gui && look.gui !== "none" ? 500 : 0 }[look.anim];
  if (msgs.some((m) => { const a = startOf(m, t); return a !== undefined && t - a < length * 4; })) return "moving " + t;
  if (look.bg === "video") return "video " + t;
  const sky = look.bg === "night" || (look.bg === "photo" && !look.photo) ? Math.floor(t / 200) : 0;
  return msgs.map((m) => (startOf(m, t) === undefined ? 0 : 1)).join("") + ":" + sky + ":" + part.length;
}

const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150;
};
const inkOn = (hex: string) => (light(hex) ? "#14101f" : "#f4efff");
const shade = (hex: string) => "#" + [1, 3, 5].map((i) => {
  const v = parseInt(hex.slice(i, i + 2), 16);
  return Math.round(v + ((light(hex) ? 0 : 255) - v) * 0.09).toString(16).padStart(2, "0");
}).join("");

/* Pixel-art night sky, shared by the page backdrop and the video background */
export function drawNight(x: CanvasRenderingContext2D, w: number, h: number, t: number, c: number) {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#0b0522"); g.addColorStop(1, "#2b1270");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const snap = (v: number) => Math.floor(v / c) * c;
  x.fillStyle = "#b9a2ff";
  for (let i = 1; i <= 70; i++) {
    x.globalAlpha = 0.2 + 0.8 * Math.abs(Math.sin(t / 900 + i));
    x.fillRect(snap(Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * w), snap(Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1) * h * 0.75), c, c);
  }
  x.globalAlpha = 1;
  const r = Math.min(w, h) * 0.09, mx = w * 0.84, my = r * 1.35;
  for (let a = snap(mx - r); a < mx + r; a += c)
    for (let b = snap(my - r); b < my + r; b += c)
      if (Math.hypot(a - mx, b - my) <= r && Math.hypot(a - mx - r * 0.45, b - my + r * 0.2) > r * 0.8) {
        x.fillStyle = (a * 7 + b * 3) % (c * 5) ? "#cfb0ff" : "#9d6dff";
        x.fillRect(a, b, c, c);
      }
  [["#3d1c96", 0.8, 9000], ["#241063", 0.88, 6000], ["#10072e", 0.95, 4000]].forEach(([color, level, speed], k) => {
    x.fillStyle = color as string;
    for (let a = 0; a < w; a += c) {
      const s = a / c / 5 + t / (speed as number) + k * 2;
      const top = snap(h * (level as number) - (Math.abs(Math.sin(s)) + Math.abs(Math.sin(s * 2.3))) * c * 4);
      x.fillRect(a, top, c, h - top);
    }
  });
}

function box(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number | number[], c: string) {
  x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill();
}
function tail(x: CanvasRenderingContext2D, a: number, b: number, d: number, c: string) {
  x.fillStyle = c; x.beginPath(); x.moveTo(a, b - 18);
  x.quadraticCurveTo(a, b - 4, a + 8 * d, b);
  x.quadraticCurveTo(a - 4 * d, b + 1, a - 13 * d, b - 5); x.fill();
}
function text(x: CanvasRenderingContext2D, t: string, a: number, b: number, size: number, color: string, align: CanvasTextAlign = "left") {
  x.font = size + "px " + FONT; x.fillStyle = color; x.textAlign = align; x.fillText(t, a, b);
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const out = (v: number) => 1 - Math.pow(1 - v, 3);

// Original line doodles for the chat wallpaper
const DOODLES = [
  "M3 6h10v7a5 5 0 0 1-10 0zM13 8h2a3 3 0 0 1 0 6h-2M6 1v3M10 1v3", "M9 16C-4 7 4-2 9 4c5-6 13 3 0 12z",
  "M9 1l2.500 5 5.500 1-4 4 1 6-5-3-5 3 1-6-4-4 5.500-1z", "M4 14a4 4 0 0 1 0-8 5 5 0 0 1 10 0 4 4 0 0 1 0 8z",
  "M2 16C2 6 8 2 16 2c0 8-4 14-14 14zM2 16L11 7", "M1 4h16v11H1zM1 4l8 6 8-6",
  "M6 14V3l10-2v11M6 14a2.500 2.500 0 1 1-5 0 2.500 2.500 0 1 1 5 0M16 12a2.500 2.500 0 1 1-5 0 2.500 2.500 0 1 1 5 0",
  "M1 9c4-7 10-7 13 0-3 7-9 7-13 0zM14 9l4-4v8zM5 8h.1", "M9 1a6 6 0 0 1 0 12A6 6 0 0 1 9 1M9 13l-2 3h4zM9 16c-2 2 2 2 0 4",
  "M2 9a7 7 0 0 1 14 0zM9 9v6a2 2 0 0 1-4 0", "M13 1l4 4-11 11-5 1 1-5z", "M4 1h10v16H4zM8 14h2",
];
let doodlePaths: Path2D[] | null = null;
function wallpaper(x: CanvasRenderingContext2D, top: number, bottom: number, color: string) {
  doodlePaths ??= DOODLES.map((d) => new Path2D(d));
  x.save(); x.globalAlpha = 0.11; x.strokeStyle = color; x.lineWidth = 1.1;
  for (let row = 0; top + row * 27 < bottom; row++) for (let col = 0; col < 16; col++) {
    const n = (row * 7 + col * 5 + ((row * col) % 3)) % DOODLES.length;
    x.save(); x.translate(28 + col * 27 + (row % 2) * 13, top + row * 27 + ((col * 11) % 7)); x.rotate((((row * 13 + col * 29) % 9) - 4) / 8);
    x.stroke(doodlePaths[n]); x.restore();
  }
  x.restore();
}

// the night sky is costly to paint, so reuse it until it changes
let sky: { key: string; canvas: HTMLCanvasElement } | null = null;
function nightSky(x: CanvasRenderingContext2D, t: number, scale: number) {
  const step = Math.floor(t / 200) * 200, key = `${step}:${scale}`;
  if (sky?.key !== key) {
    const canvas = sky?.canvas ?? document.createElement("canvas");
    canvas.width = 462 * scale; canvas.height = 822 * scale;
    const y = canvas.getContext("2d")!;
    y.setTransform(scale, 0, 0, scale, 0, 0);
    drawNight(y, 462, 822, step, 6);
    sky = { key, canvas };
  }
  x.drawImage(sky.canvas, 0, 0, 462, 822);
}

function paint(x: CanvasRenderingContext2D, msgs: Timed[], t: number, look: Look, hits?: Hit[], zones?: Zone[]) {
  const part = look.cuts?.filter((v) => v.at * 1000 <= t) ?? [], cutAt = part.length > 1 && part[part.length - 1].gui && !part[part.length - 1].tr ? part[part.length - 1].at * 1000 : null;
  look = lookAt(look, t);
  const { name, avatar, photo, anim, bg, app, os, colors, texts, notificationText, resetLine } = look;
  const android = os === "android", wa = app === "whatsapp", snap = app === "snapchat", insta = app === "instagram";
  const scale = x.canvas.width / 462;
  x.setTransform(scale, 0, 0, scale, 0, 0);
  x.clearRect(0, 0, 462, 822);
  backdrop(x, look, t, scale);

  const inset = topInset(app);
  const endless = resetLine <= 0;
  const capacity = Math.max(100, (endless ? 567 : Math.min(577, resetLine - 213)) - inset);
  const height = (a: Timed[]) => a.reduce((s, m) => s + m.h + 8, 0);
  let shown = msgs.filter((m) => startOf(m, t) !== undefined).sort((a, b) => (startOf(a, t) as number) - (startOf(b, t) as number));
  // a message that doesn't fit starts a fresh page, also for hand-timed clips
  if (!endless) {
    let page: Timed[] = [];
    for (const m of shown) { if (page.length && height([...page, m]) > capacity) page = []; page.push(m); }
    shown = page;
  }
  const next = look.dots === false ? undefined : typingAt(msgs, t);
  if (next && !endless && shown.length && height([...shown, next]) > capacity) shown = [];
  const typed = (m: Timed) => out(clamp((t - (m.segs.find((v) => t >= v[3] && t < v[1])?.[3] ?? t)) / 220));
  const dots = next ? 42 * typed(next) : 0;
  const newest = shown[shown.length - 1];
  const grown = newest ? height(shown) - (newest.h + 8 - (seg(newest, t)![3] < seg(newest, t)![0] ? 42 : 0)) * (anim === "none" && look.gui !== "grow" ? 0 : 1 - out(clamp((t - (startOf(newest, t) as number)) / 180))) : 0;
  const scroll = endless ? Math.max(0, grown + dots - capacity) : 0;
  const body = inset + (newest || next ? grown + dots - scroll + 10 : 0);

  const header = look.header !== false, bar = look.bar, head0 = header ? 109 : 203, card = head0 - (bar?.show ? 34 : 0);
  const enter = next && !shown.length ? next.segs.find((v) => t >= v[3] && t < v[0])![3] : shown.length === 1 && seg(shown[0], t)![3] === seg(shown[0], t)![0] ? seg(shown[0], t)![0] : null;
  const k2 = cutAt !== null && t - cutAt < 450 ? out(clamp((t - cutAt) / 450)) : enter === null ? 1 : out(clamp((t - enter) / 450));
  x.save();
  if (look.gui === "down") x.translate(0, -(203 + body) * (1 - k2));
  if (look.gui === "up") x.translate(0, 720 * (1 - k2));
  if (look.gui === "pop") { x.translate(231, 203); x.scale(0.3 + 0.7 * k2, 0.3 + 0.7 * k2); x.translate(-231, -203); }
  x.save(); x.beginPath(); x.roundRect(25, card, 412, Math.max(0, 203 + body - card), android ? 20 : 14); x.clip();
  const ink = colors.ink ?? inkOn(colors.head), control = colors.control;
  x.fillStyle = colors.chat;
  if (colors.chatb) { const g = x.createLinearGradient(0, card, 0, 203 + body); g.addColorStop(0, colors.chat); g.addColorStop(1, colors.chatb); x.fillStyle = g; }
  x.fillRect(25, card, 412, 203 + body - card);
  if (wa) wallpaper(x, 205, 203 + body, inkOn(colors.chat));
  if (header) { x.fillStyle = colors.head; x.fillRect(25, 109, 412, 94); }
  if (bar?.show) {
    const back = bar.bg || (header ? colors.head : colors.chat);
    x.fillStyle = back; x.fillRect(25, card, 412, 34);
    statusBar(x, bar, android, card, inkOn(back), zones);
    x.strokeStyle = control; x.lineWidth = 2.3;
  }
  x.strokeStyle = control; x.lineWidth = 2.3; x.lineCap = "round"; x.lineJoin = "round";
  const zone = (key: Zone["key"], zx: number, zy: number, w: number, h: number, msg?: number) => zones?.push({ key, msg, x: zx, y: zy, w, h });

  const face = (cx: number, cy: number, r: number) => {
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
    if (avatar) {
      const s = Math.min(avatar.width, avatar.height);
      x.drawImage(avatar, (avatar.width - s) / 2, (avatar.height - s) / 2, s, s, cx - r, cy - r, r * 2, r * 2);
    } else {
      box(x, cx - r, cy - r, r * 2, r * 2, 0, "#6b7c85");
      text(x, Array.from(name.trim())[0] || "", cx, cy + r * 0.34, r * 0.95, "#ffffff", "center");
    }
    x.restore();
    zone("avatar", cx - r, cy - r, r * 2, r * 2);
  };
  const label = (value: string, lx: number, ly: number, font: string, color: string, max: number, align: CanvasTextAlign = "left") => {
    x.font = font; x.fillStyle = color; x.textAlign = align;
    let s = value;
    while (s && x.measureText(s).width > max) s = Array.from(s).slice(0, -1).join("");
    x.fillText(s, lx, ly);
    return x.measureText(s).width;
  };

  if (header) {
  // back button
  const icon = (id: string, cx: number, path: () => void) => {
    const set = look.icons?.[id];
    if (set?.hide) return;
    if (set?.bg) box(x, cx - 18, 138, 36, 36, 18, set.bg);
    x.strokeStyle = set?.color ?? control; x.beginPath(); path(); x.stroke();
    zones?.push({ key: "icon", id, x: cx - 18, y: 138, w: 36, h: 36 });
  };
  icon("back", android ? 52 : 47, () => {
  if (android) { x.moveTo(62, 156); x.lineTo(42, 156); x.moveTo(50, 148); x.lineTo(42, 156); x.lineTo(50, 164); }
  else { x.moveTo(52, 146); x.lineTo(42, 156); x.lineTo(52, 166); }
  });
  const centered = app === "messages" && !android;
  const camera = (cx: number) => { x.roundRect(cx, 147, 22, 18, android ? 3 : 5); x.moveTo(cx + 22, 153); x.lineTo(cx + 30, 148); x.lineTo(cx + 30, 164); x.lineTo(cx + 22, 159); };
  const phone = (cx: number) => { x.moveTo(cx, 147); x.quadraticCurveTo(cx - 1, 165, cx + 18, 166); x.lineTo(cx + 20, 160); x.lineTo(cx + 13, 157); x.lineTo(cx + 10, 160); x.quadraticCurveTo(cx + 5, 157, cx + 4, 153); x.lineTo(cx + 8, 150); x.lineTo(cx + 5, 145); x.closePath(); };
  const dotted = !centered && android && (wa || app === "messages");
  const cam = centered ? 380 : dotted ? 326 : 346;
  icon("camera", cam + 14, () => camera(cam));
  if (!centered) icon("call", (dotted ? 374 : 398) + 10, () => phone(dotted ? 374 : 398));
  if (dotted) icon("more", 418, () => { for (const d of [148, 156, 164]) { x.moveTo(418, d); x.lineTo(418.1, d); } });
  if (centered) {
    face(231, 144, 26);
    const w = label(name + "  ›", 231, 188, "13px " + FONT, ink, 220, "center");
    zone("name", 231 - w / 2, 173, w, 20);
  } else {
    if (insta || snap) {
      let ring: string | CanvasGradient = "#fffc00";
      if (insta) { const g = x.createLinearGradient(66, 178, 112, 134); g.addColorStop(0, "#feda75"); g.addColorStop(0.5, "#d62976"); g.addColorStop(1, "#4f5bd5"); ring = g; }
      x.save(); x.strokeStyle = ring; x.lineWidth = snap ? 4 : 2.5; x.beginPath(); x.arc(92, 156, 24, 0, 7); x.stroke(); x.restore();
    }
    face(92, 156, 21);
    const sub = next?.p === 1 && (wa || insta) ? "typing…" : wa ? texts.status : insta ? "Active now" : "";
    const max = 188;
    const w = label(name, 122, sub ? 154 : 162, "600 17px " + FONT, ink, max);
    zone("name", 122, sub ? 137 : 145, Math.max(w, 40), 20);
    if (sub) {
      const sw = label(sub, 122, 172, "11px " + FONT, ink === "#14101f" ? "#54656f" : "#aebac1", max);
      if (wa) zone("status", 122, 160, Math.max(sw, 40), 16);
    }
  }
  const tag = notificationText.trim();
  if (tag && !look.icons?.badge?.hide) {
    x.font = "11px " + FONT;
    const full = x.measureText(tag).width, fit = Math.min(1, 380 / full);
    const w = Math.max(20, full * fit + 10);
    box(x, 36, 118, w, 18, 9, look.icons?.badge?.bg ?? (wa && android ? "#00a884" : snap || insta ? "#ff3b55" : control));
    text(x, tag, 36 + w / 2, 131, 11 * fit, look.icons?.badge?.color ?? "#ffffff", "center");
    zone("badge", 36, 118, w, 18);
  }

  }
  if (wa) {
    const dark = !light(colors.chat), pill = dark ? "#1d282f" : "#ffffff";
    x.font = "12px " + FONT;
    const dw = Math.max(50, x.measureText(texts.date).width + 22);
    box(x, 231 - dw / 2, 213, dw, 22, 7, pill);
    text(x, texts.date, 231, 228, 12, dark ? "#d1d7db" : "#54656f", "center");
    zone("date", 231 - dw / 2, 213, dw, 22);
    box(x, 56, 243, 350, 56, 8, dark ? "#182229" : "#ffeecd");
    const lines = [""];
    x.font = "11.500px " + FONT;
    for (const word of texts.notice.split(/\s+/)) {
      const next = (lines[lines.length - 1] + " " + word).trim();
      if (x.measureText(next).width > 320) lines.push(word); else lines[lines.length - 1] = next;
    }
    lines.slice(0, 3).forEach((l, i) => text(x, (i ? "" : "🔒 ") + l, 231, 260 + i * 16, 11.5, dark ? "#ffd279" : "#54656f", "center"));
    zone("notice", 56, 243, 350, 56);
  }

  const top = 213 + inset;
  if (scroll) { x.beginPath(); x.rect(0, top - 4, 462, 822); x.clip(); }
  let y = top - scroll;
  // while a message is dragged, the others open a slot for it and glide there
  const drag = look.drag, order = [...shown];
  const a0 = drag ? order.findIndex((m) => msgs.indexOf(m) === drag.from) : -1, b0 = drag ? order.findIndex((m) => msgs.indexOf(m) === drag.over) : -1;
  if (a0 >= 0 && b0 >= 0) order.splice(b0, 0, ...order.splice(a0, 1));
  const slots = new Map<Timed, number>();
  for (const m of order) { slots.set(m, y); y += m.h + 8; }
  const held = a0 >= 0 ? shown[a0] : null;
  for (const m of held ? [...shown.filter((v) => v !== held), held] : shown) {
    const right = m.p === 2 && !snap;
    const st = styleOf(m.fonts);
    const color = st.bg?.[0] ?? (m.p === 2 ? colors.p2 : colors.p1);
    const a = right ? 411 - m.w : 49;
    const edge = right ? 411 : 49;
    const length = { pop: 220, down: 350, up: 350, sides: 350, fade: 500, bounce: 550, type: 200, none: 1 }[anim];
    const p = anim === "none" ? 1 : clamp(((t - (startOf(m, t) as number)) * rateOf(m, t)) / length), k = out(p);
    const index = msgs.indexOf(m);
    let y = slots.get(m)!;
    if (look.place) y = look.place(index, m === held ? drag!.y - m.h / 2 : y);
    if (y + m.h > top) zone("msg", a, y, m.w, m.h, index);
    x.save(); x.globalAlpha = anim === "bounce" ? clamp(p * 3) : k;
    if (anim === "down") x.translate(0, -50 * (1 - k));
    if (anim === "up") x.translate(0, 50 * (1 - k));
    if (anim === "sides") x.translate((right ? 1 : -1) * 250 * (1 - k), 0);
    if (anim === "pop" || anim === "bounce") {
      const s = anim === "pop" ? 0.8 + 0.2 * k : 0.4 + 0.6 * (1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2);
      x.translate(edge, y + m.h); x.scale(s, s); x.translate(-edge, -y - m.h);
    }
    if (m.image && m.imageW && m.imageH) {
      x.save(); x.beginPath(); x.roundRect(a, y, m.imageW, m.imageH, android ? 14 : 12); x.clip();
      x.drawImage(m.image, a, y, m.imageW, m.imageH);
      x.restore();
    } else {
      const end = m.p === 2 ? colors.p2b : colors.p1b, bgs = st.bg ?? (end ? [color, end] : undefined);
      if (bgs) {
        let fill: string | CanvasGradient = color;
        if (bgs[1]) { const g = x.createLinearGradient(a, y, a + m.w, y + m.h); g.addColorStop(0, bgs[0]); g.addColorStop(1, bgs[1]); fill = g; }
        x.fillStyle = fill; x.beginPath(); x.roundRect(a, y, m.w, m.h, 18); x.fill();
        if (app === "messages" && !android) tail(x, edge, y + m.h, right ? 1 : -1, bgs[1] ?? color);
        if (snap) label(m.p === 2 ? "ME" : name.toUpperCase(), a + 4, y + 12, "700 11px " + FONT, inkOn(color), 280);
      } else if (snap) {
        box(x, a - 8, y + 2, 3, m.h - 4, 2, color);
        label(m.p === 2 ? "ME" : name.toUpperCase(), a + 4, y + 12, "700 11px " + FONT, color, 280);
      } else if (wa) {
        box(x, a, y, m.w, m.h, android ? 10 : 14, color);
        if (android) { x.beginPath(); x.moveTo(edge + (right ? -10 : 10), y); x.lineTo(edge + (right ? 7 : -7), y); x.lineTo(edge, y + 11); x.fill(); }
        else tail(x, edge, y + m.h, right ? 1 : -1, color);
      } else {
        let fill: string | CanvasGradient = color;
        if (insta && right) { const g = x.createLinearGradient(0, 213, 0, 780); g.addColorStop(0, "#a334fa"); g.addColorStop(1, color); fill = g; }
        x.fillStyle = fill; x.beginPath();
        x.roundRect(a, y, m.w, m.h, android && !insta ? (right ? [21, 21, 5, 21] : [21, 21, 21, 5]) : insta ? 21 : 18);
        x.fill();
        if (app === "messages" && !android) tail(x, edge, y + m.h, right ? 1 : -1, color);
      }
      const drop = snap ? 6 : 0, tx = snap ? a + 4 : a + 16;
      const fg = (m.p === 2 ? colors.p2t : colors.p1t) ?? inkOn(snap && !bgs ? colors.chat : color);
      if (m.dots) for (let i = -1; i <= 1; i++) { x.fillStyle = fg; x.beginPath(); x.arc(a + 32 + i * 11, y + 18, 3.6, 0, 7); x.fill(); }
      const total = textLength(m);
      let left = anim === "type" ? Math.floor(total * clamp(((t - (startOf(m, t) as number)) * rateOf(m, t)) / Math.min(1200, total * 35))) : total;
      x.font = "17px " + FONT;
      const space = x.measureText(" ").width;
      m.lines.forEach((l, i) => {
        let px = tx;
        for (const piece of l) {
          const { chars, prefixes } = cachedPiece(piece);
          x.font = piece.font; x.fillStyle = fg; x.textAlign = "left";
          if (st.letters) {
            let cx = px;
            chars.forEach((ch, j) => {
              const s = st.letters![piece.start + j];
              x.font = s?.f ? `17px "${s.f}", ${FONT}` : piece.font;
              const w = x.measureText(ch).width;
              if (j < left) {
                if (s?.hl) { x.fillStyle = s.hl; x.fillRect(cx, y + 9 + drop + i * 24, w + 0.5, 23); }
                x.fillStyle = s?.c ?? fg; x.fillText(ch, cx, y + 26 + drop + i * 24);
              }
              cx += w;
            });
          } else x.fillText(prefixes[Math.max(0, Math.min(chars.length, left))], px, y + 26 + drop + i * 24);
          if (hits) {
            let hx = px;
            chars.forEach((ch, j) => {
              const f = st.letters?.[piece.start + j]?.f;
              x.font = f ? `17px "${f}", ${FONT}` : piece.font;
              const w = x.measureText(ch).width;
              hits.push({ msg: index, word: piece.word, ch: piece.start + j, x: hx, y: y + 9 + drop + i * 24, w, h: 23 });
              hx += w;
            });
          }
          left -= chars.length; px += piece.w + space;
        }
      });
      if (wa) {
        const mine = m.p === 2, tx2 = a + m.w - (mine ? 24 : 8), ty = y + m.h - 7;
        x.globalAlpha *= 0.65;
        label(texts.time, tx2, ty, "10px " + FONT, fg, 62, "right");
        zone("time", tx2 - 46, ty - 10, 46, 13);
        if (mine) {
          x.strokeStyle = light(color) ? "#34b7f1" : "#53bdeb"; x.lineWidth = 1.4;
          x.beginPath(); for (const d of [0, 5]) { x.moveTo(tx2 + 4 + d, ty - 4); x.lineTo(tx2 + 7 + d, ty - 1); x.lineTo(tx2 + 13 + d, ty - 8); } x.stroke();
        }
      }
    }
    x.restore();
    // the dots fade away underneath the arriving message
    if (seg(m, t)![3] < seg(m, t)![0] && p < 1) typingDots(m, y, 1 - clamp(p * 1.6));
  }
  if (next) typingDots(next, shown.length ? y : top - scroll, typed(next));
  function typingDots(msg: Timed, at: number, alpha: number) {
    typingIndicator(x, { app, mine: msg.p === 2, y: at, color: look.typingColors?.bg ?? styleOf(msg.fonts).bg?.[0] ?? (msg.p === 2 ? colors.p2 : colors.p1), dot: look.typingColors?.dot ?? inkOn(msg.p === 2 ? colors.p2 : colors.p1), t, on: typed(msg) || 1, alpha, avatar, name });
  }
  x.restore();
  x.restore();
}

function backdrop(x: CanvasRenderingContext2D, { bg, photo, video, behind }: Look, t: number, scale: number) {
  if (bg === "video" && behind) return; // the preview plays the video underneath, so the canvas stays see-through
  if (bg === "video" && video) {
    // fill the 9:16 frame, trimming whatever hangs over the sides
    const v = video as { videoWidth?: number; videoHeight?: number; width: number; height: number }, w = v.videoWidth || v.width, h = v.videoHeight || v.height, s = Math.max(462 / w, 822 / h);
    x.drawImage(video, (462 - w * s) / 2, (822 - h * s) / 2, w * s, h * s);
  } else if (bg === "video") nightSky(x, t, scale);
  else if (bg === "night" || (bg === "photo" && !photo)) nightSky(x, t, scale);
  else if (bg === "green") { x.fillStyle = "#00ff00"; x.fillRect(0, 0, 462, 822); }
  else if (bg === "photo" && photo) {
    const s = Math.max(462 / photo.width, 822 / photo.height);
    x.drawImage(photo, (462 - photo.width * s) / 2, (822 - photo.height * s) / 2, photo.width * s, photo.height * s);
  }
}
const inTr = (cuts: Cut[] | undefined, t: number) => cuts?.findIndex((c, i) => i > 0 && !!c.tr && Math.abs(t - c.at * 1000) < c.tr.dur * 500) ?? -1;
const layers: HTMLCanvasElement[] = [];
// every grain has its own fixed random numbers, so preview and export match
const rand = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
export function draw(x: CanvasRenderingContext2D, msgs: Timed[], t: number, look: Look, hits?: Hit[], zones?: Zone[]) {
  const i = inTr(look.cuts, t);
  if (i < 0) return paint(x, msgs, t, look, hits, zones);
  const cuts = look.cuts!, { dur } = cuts[i].tr!, p = clamp((t - cuts[i].at * 1000) / (dur * 1000) + 0.5);
  const { width, height } = x.canvas, scale = width / 462;
  const [before, after] = [cuts[i - 1], cuts[i]].map((c, k) => {
    const canvas = (layers[k] ??= document.createElement("canvas"));
    canvas.width = width; canvas.height = height;
    paint(canvas.getContext("2d")!, msgs, t, { ...look, cuts: [{ ...c, at: 0, bg: "clear" }] });
    return canvas;
  });
  x.setTransform(scale, 0, 0, scale, 0, 0); x.clearRect(0, 0, 462, 822);
  backdrop(x, lookAt(look, t), t, scale);
  // the same window, turned to sand colour, for the grains in flight
  const sands = [before, after].map((img, k) => {
    const canvas = (layers[k + 2] ??= document.createElement("canvas"));
    canvas.width = width; canvas.height = height;
    const y = canvas.getContext("2d")!;
    y.drawImage(img, 0, 0);
    y.globalCompositeOperation = "source-atop"; y.fillStyle = "#d2a86acc"; y.fillRect(0, 0, width, height);
    return canvas;
  });
  // scatter 0 = in place, 1 = blown away. The old window goes right to left, the new one settles left to right
  const grains = (k: number, scatter: (delay: number) => number) => {
    // Larger tiles keep the same sand-like effect with far fewer drawImage calls.
    const size = 8, cols = Math.ceil(462 / size), rows = Math.ceil(822 / size);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const n = row * cols + col + k * 20000, r = rand(n), r2 = rand(n + 0.37);
      const g = scatter((k ? col / cols : 1 - col / cols) * 0.6 + r * 0.4);
      if (g >= 1) continue;
      const s = size * (1 - 0.65 * g);
      x.globalAlpha = 1 - g * g;
      x.drawImage(g > 0.08 ? sands[k] : k ? after : before, col * size * scale, row * size * scale, size * scale, size * scale,
        col * size + g * (60 + 170 * r2) + Math.sin(g * 9 + r * 6) * 14 * g, row * size - g * (20 + 130 * r) + 40 * g * g, s + 0.4, s + 0.4);
    }
    x.globalAlpha = 1;
  };
  if (p < 0.65) grains(0, (d) => clamp((p * 1.9 - d * 0.8) / 0.4));
  if (p > 0.35) grains(1, (d) => 1 - out(clamp(((p - 0.35) * 1.9 - d * 0.8) / 0.4)));
}
