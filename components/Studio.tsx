"use client";
import { Apple, Bot, Bell, Camera, ChevronUp, Contact, FileArchive, Film, Gauge, Ghost, Image as ImageIcon, ImagePlus, Images, Layers, MessageCircle, Phone, Scissors, Send, Smartphone, SwatchBook, Trash2, Wallpaper, Droplet, Download, Mic, Music, Palette, PenLine, Sparkles, UserRound, RotateCcw } from "lucide-react";
import Timeline, { peaksOf, keyOf, type Change, type Clock, type Pick, type Seg, type Sound } from "./Timeline";
import Player from "./Player";
import ColorPicker from "./ColorPicker";
import { DEFAULT_KEYS, comboOf } from "./Shortcuts";
import { ColorPanel, PreviewMenu, TopBarSettings, type Target } from "./Extras";
import { DEFAULT_BAR, styleOf, type Icons, type MsgStyle } from "@/lib/extras";
import { GuiTrack, IconPop, withTransition } from "./Gui";
import { DEFAULT_MSG_SOUND, MsgSoundPanel, useMsgSound, upgradeSound } from "./MsgSound";
import PanelHero from "./PanelHero";
import { blocksOf, toScript, type Block } from "@/lib/script";
import FontLayer, { loadFont } from "./FontLayer";
import { keys as savedKeys, get, pack, put, unpack } from "@/lib/save";
import { layout, type Hit, type Zone } from "@/lib/story";
import { talking } from "@/lib/silence";
import { wav } from "@/lib/wav";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { ANIMS, APPS, BACKGROUNDS, DEFAULT_TEXTS, THEMES, draw, frameKey, duration, parse, schedule, type Colors, type Look, type OS, type Message, type Side, type Timed, type Cut } from "@/lib/story";
import type { ExportSettings, saveVideo as SaveJob } from "@/lib/export";
import { elevenVoices, speech, type ElevenVoice, type Engine } from "@/lib/voices";
import { type SpeechAudio, type SpeechClip } from "@/lib/tts";

const SAMPLE = `Other: Hey, How do you Make A Fake Text Conversation Video ?\nOther: you seem to be good at it\nYou: You've come to the right place to ask about it\nYou: I use niteveil.net\nYou: to create those fake text conversation videos`;
const side = (p: Side) => (p === 2 ? "You" : "Other");

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const VOICE_OPTIONS = [
  { id: "af_heart", label: "Heart · American female" },
  { id: "af_alloy", label: "Alloy · American female" },
  { id: "af_aoede", label: "Aoede · American female" },
  { id: "af_bella", label: "Bella · American female" },
  { id: "af_jessica", label: "Jessica · American female" },
  { id: "af_kore", label: "Kore · American female" },
  { id: "af_nicole", label: "Nicole · American female" },
  { id: "af_nova", label: "Nova · American female" },
  { id: "af_river", label: "River · American female" },
  { id: "af_sarah", label: "Sarah · American female" },
  { id: "af_sky", label: "Sky · American female" },
  { id: "am_adam", label: "Adam · American male" },
  { id: "am_echo", label: "Echo · American male" },
  { id: "am_eric", label: "Eric · American male" },
  { id: "am_fenrir", label: "Fenrir · American male" },
  { id: "am_liam", label: "Liam · American male" },
  { id: "am_michael", label: "Michael · American male" },
  { id: "am_onyx", label: "Onyx · American male" },
  { id: "am_puck", label: "Puck · American male" },
  { id: "am_santa", label: "Santa · American male" },
  { id: "bf_alice", label: "Alice · British female" },
  { id: "bf_emma", label: "Emma · British female" },
  { id: "bf_isabella", label: "Isabella · British female" },
  { id: "bf_lily", label: "Lily · British female" },
  { id: "bm_daniel", label: "Daniel · British male" },
  { id: "bm_fable", label: "Fable · British male" },
  { id: "bm_george", label: "George · British male" },
  { id: "bm_lewis", label: "Lewis · British male" },
] as const;

type SettingsCategory = "script" | "profile" | "look" | "motion" | "voice" | "sound" | "export";
const SETTINGS_CATEGORIES: { id: SettingsCategory; label: string; hint: string }[] = [
  { id: "script", label: "Script", hint: "Write the conversation" },
  { id: "profile", label: "Profile", hint: "Contact name and avatar" },
  { id: "look", label: "Appearance", hint: "Phone style, colors and background" },
  { id: "motion", label: "Motion", hint: "Animation, speed and page breaks" },
  { id: "voice", label: "AI voices", hint: "Voices for You and Other" },
];

const APP_ICONS = { messages: MessageCircle, whatsapp: Phone, instagram: Camera, snapchat: Ghost };
type Snap = { script: string; custom: Record<number, Seg[]>; sfx: Sound[]; fonts: Record<number, Record<number, string>>; voiceDur: number[]; cuts: Cut[] };
type Copy = { typing?: number; at: number; len: number; track: number; rate?: number; msg?: { p: Side; t: string; fonts?: Record<number, string> }; sound?: Sound };
type TimelineItem = { index: number; p: Side; startSec: number; durationSec: number; text: string; image: boolean };
const RAIL = { script: PenLine, profile: UserRound, look: Palette, motion: Sparkles, voice: Mic, sound: Music, export: Download };
function RailIcon({ id }: { id: SettingsCategory }) { const Icon = RAIL[id]; return <Icon size={20} strokeWidth={1.7} />; }

function buildTimeline(messages: Message[]): TimelineItem[] {
  let start = 0, previousLength = 0;
  return messages.map((message, index) => {
    const durationSec = Math.max(0.7, Math.min(3.2, 0.7 + (message.t?.length ?? 0) * 0.04));
    if (index) start += previousLength;
    previousLength = durationSec;
    return { index, p: message.p, startSec: start, durationSec, text: message.t, image: !!message.image };
  });
}
function SettingsIcon({ name }: { name: SettingsCategory }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" {...common}>
      {name === "profile" && <><circle cx="12" cy="8" r="3.3" /><path d="M5.2 20c.7-3.2 3.2-5 6.8-5s6.1 1.8 6.8 5" /></>}
      {name === "look" && <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" fill="#11091f" /><circle cx="15" cy="12" r="2" fill="#11091f" /><circle cx="8" cy="18" r="2" fill="#11091f" /></>}
      {name === "motion" && <><path d="M3 12h2l2.2-6 4.2 12 2.3-7 2 4H21" /></>}
      {name === "voice" && <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-3 0h6" /></>}
      {name === "sound" && <><path d="M4 10v4h4l5 4V6l-5 4H4Z" /><path d="M17 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11" /></>}
      {name === "export" && <><path d="M12 3v12m-4-4 4 4 4-4" /><path d="M5 15v5h14v-5" /></>}
    </svg>
  );
}

export default function Studio({ videos }: { videos: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const previewFrame = useRef<HTMLDivElement>(null);
  const avatarCropStage = useRef<HTMLDivElement>(null);
  const avatarDrag = useRef<{ pointerId: number; clientX: number; clientY: number; offsetX: number; offsetY: number } | null>(null);
  const audioPlayer = useRef<HTMLAudioElement>(null);
  const voiceAudioContext = useRef<AudioContext | null>(null);
  const voiceSources = useRef<Set<AudioBufferSourceNode>>(new Set());
  const speechCache = useRef<Map<string, SpeechAudio>>(new Map());
  const voiceRunId = useRef(0);
  const manualImageInput = useRef<HTMLInputElement>(null);
  const p1ImageInput = useRef<HTMLInputElement>(null);
  const p2ImageInput = useRef<HTMLInputElement>(null);
  const scriptInput = useRef<HTMLTextAreaElement>(null);
  const scriptCursor = useRef(0);
  const imageSequence = useRef(0);
  const story = useRef<{ msgs: Timed[]; start: number; elapsed: number; speed: number; nextSpeechIndex: number; speechClips: SpeechClip[]; fromIndex: number; timelineOffset: number; timelineTotal: number }>({ msgs: [], start: 0, elapsed: 0, speed: 1, nextSpeechIndex: 0, speechClips: [], fromIndex: 0, timelineOffset: 0, timelineTotal: 0 });
  const [custom, setCustom] = useState<Record<number, Seg[]>>({});
  const [cuts, setCuts] = useState<Cut[]>([{ at: 0 }]);
  const [iconPop, setIconPop] = useState<{ id: string; x: number; y: number } | null>(null);
  const [typingColors, setTypingColors] = useState<{ bg?: string; dot?: string }>({});
  const [restart, setRestart] = useState(false);
  const [msgSound, setMsgSound] = useState(DEFAULT_MSG_SOUND);
  const clip1 = useMsgSound(msgSound.p1), clip2 = useMsgSound(msgSound.p2);
  const [engine, setEngine] = useState<Engine>("local");
  const [elVoice, setElVoice] = useState({ p1: "", p2: "" });
  const [elKey, setElKey] = useState("");
  const [elList, setElList] = useState<ElevenVoice[]>([]);
  // the key stays out of the project save
  useEffect(() => setElKey(localStorage.getItem("elevenlabs-key") ?? ""), []);
  const loadVoices = async (key = elKey) => {
    try {
      const list = await elevenVoices(key);
      setElList(list); setError("");
      setElVoice((v) => ({ p1: v.p1 || list[0]?.voice_id || "", p2: v.p2 || list[1]?.voice_id || list[0]?.voice_id || "" }));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not reach ElevenLabs."); }
  };
  useEffect(() => { if (engine === "eleven" && elKey && !elList.length) void loadVoices(); }, [engine]);
  const voiceFor = (p: Side) => (engine === "eleven" ? elVoice[`p${p}`] : p === 1 ? p1Voice : p2Voice);
  const [sfx, setSfx] = useState<Sound[]>([]);
  const [fonts, setFonts] = useState<Record<number, Record<number, string>>>({});
  const [voiceDur, setVoiceDur] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<Pick[]>([]);
  const [tlOpen, setTlOpen] = useState(false);
  const [timelineMounted, setTimelineMounted] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef<Record<string, unknown> | null>(null);
  const [razor, setRazor] = useState(false);
  const [extra, setExtra] = useState({ v: 3, a: 2 });
  const [hits, setHits] = useState<Hit[]>([]);
  const [mounted, setMounted] = useState(false);
  const clock = useRef<Clock>({ t: 0, playing: false });
  const timedRef = useRef<Timed[]>([]);
  const endRef = useRef(0);
  const wakePreviewRef = useRef<(() => void) | null>(null);
  const sfxRef = useRef<Sound[]>([]);
  const sfxPlaying = useRef(new Map<number, HTMLAudioElement>());
  const past = useRef<Snap[]>([]), future = useRef<Snap[]>([]), snapRef = useRef<Snap>(null!);
  const dragRef = useRef<{ from: number; over: number; y: number } | null>(null), posRef = useRef(new Map<number, number>());
  const [noBreaks, setNoBreaks] = useState(false);
  const clipboard = useRef<Copy[]>([]);
  const [bar, setBar] = useState(DEFAULT_BAR);
  const [header, setHeader] = useState(true);
  const [icons, setIcons] = useState<Icons>({});
  const [typing, setTyping] = useState("none");
  const [menu, setMenu] = useState<Target | null>(null);
  const styled = useRef(false);
  const [gui, setGui] = useState("none");
  const marked = useRef<{ msg: number; from: number; to: number } | null>(null);
  const onSelect = useCallback((s: { msg: number; from: number; to: number } | null) => { marked.current = s; }, []);
  const [shortcuts, setShortcuts] = useState(DEFAULT_KEYS);
  const [lift, setLift] = useState<{ from: number; to: number; dy: number; h: number } | null>(null);
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  const lastTimelineUiUpdate = useRef(0);
  const speedRef = useRef(1);
  const volumeRef = useRef(0.8);
  const loopAudioRef = useRef(true);
  const voiceVolumeRef = useRef(1);
  const [name, setName] = useState("Bro");
  const [script, setScript] = useState(SAMPLE);
  const [isManual, setManual] = useState(false);
  const [scriptImages, setScriptImages] = useState<Record<string, ImageBitmap>>({});
  const [who, setWho] = useState<Side>(1);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [anim, setAnim] = useState<Look["anim"]>("pop");
  const [bg, setBg] = useState<Look["bg"]>("night");
  const [avatar, setAvatar] = useState<ImageBitmap | null>(null);
  const [avatarSource, setAvatarSource] = useState<ImageBitmap | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState("");
  const [avatarCropOpen, setAvatarCropOpen] = useState(false);
  const [avatarZoom, setAvatarZoom] = useState(1);
  const [avatarOffset, setAvatarOffset] = useState({ x: 0, y: 0 });
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [bgVideo, setBgVideo] = useState<File | string>(videos[0] ? `/backgrounds/${videos[0]}` : "");
  const videoRef = useRef<HTMLVideoElement | null>(null), videoDirty = useRef(false);
  const [busy, setBusy] = useState("");
  const [app, setApp] = useState<Look["app"]>("messages");
  const [os, setOs] = useState<OS>("iphone");
  const [themes, setThemes] = useState<Record<string, Colors>>({});
  const [texts, setTexts] = useState(DEFAULT_TEXTS);
  const [zones, setZones] = useState<Zone[]>([]);
  const exporting = useRef(false);
  const [notificationText, setNotificationText] = useState("213");
  const [resetLine, setResetLine] = useState(680);
  const [speed, setSpeed] = useState(1);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [volume, setVolume] = useState(0.8);
  const [loopAudio, setLoopAudio] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [p1Voice, setP1Voice] = useState("am_michael");
  const [p2Voice, setP2Voice] = useState("af_heart");
  const [voiceVolume, setVoiceVolume] = useState(1);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const [activeTimelineIndex, setActiveTimelineIndex] = useState(0);
  const [timelinePosition, setTimelinePosition] = useState(0);
  const [activeInspector, setActiveInspector] = useState<SettingsCategory>("script");
  useEffect(() => { if (tlOpen) setTimelineMounted(true); }, [tlOpen]);
  const themeKey = `${app}-${os}`;
  const colors: Colors = themes[themeKey] ?? THEMES[app][os][0];
  const setColor = (patch: Partial<Colors>) => setThemes({ ...themes, [themeKey]: { ...colors, ...patch } });
  const withGaps = (messages: Message[]) => messages.map((m, i) => ({ ...m, fonts: fonts[i], typing: typing === "both" || typing === `p${m.p}` }));
  // Parsing and timing are relatively expensive (font measurement happens in layout),
  // so keep their results stable across unrelated settings-panel renders.
  const timelineMessages = useMemo(() => withGaps(parse(script, scriptImages)), [script, scriptImages, fonts, typing]);
  const blocks = useMemo(() => blocksOf(script), [script]);
  const timelineItems = useMemo(() => buildTimeline(timelineMessages), [timelineMessages]);
  const timelineTotal = useMemo(() => Math.max(4, timelineItems.reduce((total, item) => Math.max(total, item.startSec + item.durationSec), 0)), [timelineItems]);
  const timelineScale = 68;
  const timelineWidth = Math.max(540, timelineTotal * timelineScale + 70);
  const timelineTicks = useMemo(() => Array.from({ length: Math.ceil(timelineTotal / 2) + 1 }, (_, index) => index * 2), [timelineTotal]);
  const look: Look = useMemo(() => ({ name, avatar, photo, anim, bg, app, os, colors, texts, notificationText, resetLine: noBreaks ? 0 : resetLine, bar, header, icons, gui, cuts, typingColors }), [name, avatar, photo, anim, bg, app, os, colors, texts, notificationText, noBreaks, resetLine, bar, header, icons, gui, cuts, typingColors]);
  snapRef.current = { cuts, script, custom, sfx, fonts, voiceDur };
  const lookRef = useRef(look);
  lookRef.current = look;
  if (bg === "video" && videoRef.current && videoRef.current.readyState >= 2) look.behind = true;
  useEffect(() => {
    if (!bgVideo || bg !== "video") return;
    const v = document.createElement("video"), url = typeof bgVideo === "string" ? bgVideo : URL.createObjectURL(bgVideo);
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
    v.onloadeddata = v.onseeked = () => { videoDirty.current = true; };
    v.onerror = () => setError("That video can't be played in this browser. Try an MP4 (H.264).");
    v.src = url; videoRef.current = v;
    v.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:14px;pointer-events:none";
    previewFrame.current?.prepend(v);
    return () => { v.pause(); v.remove(); v.removeAttribute("src"); videoRef.current = null; if (typeof bgVideo !== "string") URL.revokeObjectURL(url); };
  }, [bgVideo, bg]);
  speedRef.current = speed;
  volumeRef.current = volume;
  loopAudioRef.current = loopAudio;
  voiceVolumeRef.current = voiceVolume;

  useEffect(() => () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  useEffect(() => () => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
  }, [avatarPreviewUrl]);

  useEffect(() => {
    const player = audioPlayer.current;
    if (!player) return;
    player.playbackRate = speed;
    player.volume = volume;
    player.loop = loopAudio;
  }, [speed, volume, loopAudio, audioUrl]);

  const stopVoicePlayback = useCallback(() => {
    for (const source of voiceSources.current) {
      try { source.stop(); } catch { /* A source may already have ended. */ }
    }
    voiceSources.current.clear();
  }, []);

  const getVoiceContext = () => {
    if (!voiceAudioContext.current) {
      const AudioContextClass = window.AudioContext;
      voiceAudioContext.current = new AudioContextClass();
    }
    if (voiceAudioContext.current.state === "suspended") void voiceAudioContext.current.resume();
    return voiceAudioContext.current;
  };

  const speakClip = (clip: SpeechAudio) => {
    const context = getVoiceContext();
    const buffer = context.createBuffer(1, clip.samples.length, clip.sampleRate);
    buffer.copyToChannel(clip.samples as Float32Array<ArrayBuffer>, 0);
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = voiceVolumeRef.current;
    source.connect(gain);
    gain.connect(context.destination);
    voiceSources.current.add(source);
    source.onended = () => voiceSources.current.delete(source);
    source.start();
  };

  const prepareSpeechClips = async (messages: Message[], from = 0): Promise<SpeechClip[]> => {
    const candidates = messages
      .map((message, messageIndex) => ({ message, messageIndex }))
      .filter(({ message, messageIndex }) => messageIndex >= from && message.t.trim().length > 0);
    const clips: SpeechClip[] = [];
    let next = 0, done = 0;
    // ElevenLabs takes four lines at once; the local model works through them one by one
    const worker = async () => {
      while (next < candidates.length) {
        const { message, messageIndex } = candidates[next++];
        const voice = voiceFor(message.p), text = message.t.trim(), key = `${engine}\u0000${voice}\u0000${text}`;
        let audio = speechCache.current.get(key);
        if (!audio) {
          audio = await speech(engine, elKey, voice, text, setVoiceStatus);
          speechCache.current.set(key, audio);
        }
        clips.push({ ...audio, messageIndex });
        setVoiceStatus(`Voices ${++done}/${candidates.length}`);
      }
    };
    await Promise.all(Array.from({ length: engine === "eleven" ? 4 : 1 }, worker));
    clips.sort((a, b) => a.messageIndex - b.messageIndex);
    setVoiceStatus(clips.length ? `Ready · ${clips.length} spoken messages` : "No text messages to speak.");
    return clips;
  };

  const play = useCallback((messages: Message[], from = 0, speechClips: SpeechClip[] = []) => {
    stopVoicePlayback();
    const x = canvas.current?.getContext("2d");
    if (x) {
      const timeline = buildTimeline(messages);
      const timelineOffset = from ? timeline[from]?.startSec ?? 0 : 0;
      sfxPlaying.current.forEach((a) => a.pause());
      const timelineTotal = timeline.reduce((total, item) => Math.max(total, item.startSec + item.durationSec), 0);
      story.current = {
        msgs: schedule(x, messages),
        start: performance.now(), elapsed: 0, speed: speedRef.current,
        nextSpeechIndex: 0, speechClips, fromIndex: from, timelineOffset, timelineTotal,
      };
      setActiveTimelineIndex(from);
      setTimelinePosition(timelineOffset);
      setPlaying(true);
      sfxPlaying.current.forEach((a) => a.pause()); sfxPlaying.current.clear();
    }
    const player = audioPlayer.current;
    if (player && player.src) {
      player.pause();
      if (from === 0) {
        player.currentTime = 0;
        player.playbackRate = speedRef.current;
        player.volume = volumeRef.current;
        player.loop = loopAudioRef.current;
        void player.play().catch(() => setError("Your browser could not play this audio file. Try MP3, WAV, or M4A."));
      }
    }
  }, [stopVoicePlayback]);

  // adding or changing content restarts the preview
  const playWithVoices = async (_messages?: Message[], _from = 0) => { run(); };

  useEffect(() => {
    const x = canvas.current!.getContext("2d")!;
    let frame = 0, idleTimer = 0, last = performance.now(), lastHits = "", lastZones = "";
    let shown = "", lastLook: unknown, lastTimed: unknown, moving = false;
    const loop = (now: number) => {
      const c = clock.current;
      if (c.playing) {
        c.t += (Math.max(0, now - last) / 1000) * speedRef.current;
        if (c.t >= endRef.current) { c.t = endRef.current; c.playing = false; setPlaying(false); }
      }
      last = now;
      if (exporting.current) { frame = requestAnimationFrame(loop); return; }
      const ms = Math.min(c.t, endRef.current - 0.001) * 1000;
      // keep the background video on the story's time. Small drift is fixed by nudging its speed:
      // jumping (seeking) stalls the decoder, which caused the stutter.
      const v = videoRef.current;
      if (v && v.readyState >= 2 && v.duration) {
        const d = v.duration, want = (c.t / speedRef.current) % d, drift = ((want - v.currentTime + d * 1.5) % d) - d / 2;
        if (c.playing) {
          if (v.paused) { if (Math.abs(drift) > 0.05) v.currentTime = want; void v.play().catch(() => {}); }
          else if (Math.abs(drift) > 1 && !v.seeking) v.currentTime = want;
          const pace = Math.abs(drift) < 0.15 ? 1 : drift > 0 ? 1.05 : 0.95;
          if (v.playbackRate !== pace) v.playbackRate = pace;
        } else { if (!v.paused) v.pause(); if (Math.abs(drift) > 0.05 && !v.seeking) v.currentTime = want; }
        lookRef.current.behind = true;
      }
      const l = lookRef.current;
      const sig = c.playing ? frameKey(timedRef.current, ms, l.behind ? { ...l, bg: l.bg === "video" ? "clear" : l.bg, cuts: l.cuts?.map((cut) => (cut.bg === "video" ? { ...cut, bg: "clear" as const } : cut)) } : l) : `still ${ms}`;
      const fresh = videoDirty.current;
      videoDirty.current = false;
      const stale = fresh || moving || !!dragRef.current || sig !== shown || lookRef.current !== lastLook || timedRef.current !== lastTimed;
      shown = sig; lastLook = lookRef.current; lastTimed = timedRef.current;
      // hold the very last frame instead of going blank at the end
      let gliding = false;
      if (stale) {
        const found: Hit[] = [], areas: Zone[] = [];
        const pos = posRef.current, drag = dragRef.current;
        const place = drag || pos.size ? (i: number, y: number) => {
          const from = pos.get(i) ?? y, to = drag && i === drag.from ? y : from + (y - from) * 0.25;
          if (Math.abs(to - y) > 0.5) gliding = true;
          pos.set(i, to); return to;
        } : undefined;
        draw(x, timedRef.current, ms, { ...lookRef.current, drag, place }, c.playing ? undefined : found, areas);
        if (!drag && !gliding) pos.clear();
        const visible = c.playing ? areas.filter((z) => z.key === "icon" || z.key === "badge") : areas;
        const zoneKey = JSON.stringify(visible);
        if (zoneKey !== lastZones) { lastZones = zoneKey; setZones(visible); }
        const key = JSON.stringify(found);
        if (key !== lastHits) { lastHits = key; setHits(found); }
        moving = gliding || !!drag;
      }
      for (const sound of sfxRef.current) {
        const on = c.playing && c.t >= sound.at && c.t < sound.at + sound.dur;
        let audio = sfxPlaying.current.get(sound.id);
        if (on && !audio) {
          audio = new Audio(sound.url);
          audio.currentTime = (sound.offset + c.t - sound.at) * (sound.rate ?? 1);
          sfxPlaying.current.set(sound.id, audio);
          void audio.play().catch(() => {});
        } else if (!on && audio) { audio.pause(); sfxPlaying.current.delete(sound.id); }
        if (on && audio) {
          const rate = speedRef.current * (sound.rate ?? 1);
          if (audio.volume !== sound.volume) audio.volume = sound.volume;
          if (audio.playbackRate !== rate) audio.playbackRate = rate;
        }
      }
      if (c.playing || moving || dragRef.current) frame = requestAnimationFrame(loop);
      else idleTimer = window.setTimeout(() => { idleTimer = 0; frame = requestAnimationFrame(loop); }, 100);
    };
    // A seek should repaint on the next display frame, not wait for the
    // 100 ms idle poll. Repeated pointer events are coalesced into one frame.
    const wake = () => {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };
    wakePreviewRef.current = wake;
    frame = requestAnimationFrame(loop);
    setMounted(true);
    const onKey = (e: KeyboardEvent) => keys.current(e);
    addEventListener("keydown", onKey);
    // start the story once the opening animation has settled
    const intro = window.setTimeout(() => { clock.current.playing = true; setPlaying(true); }, 1300);
    return () => {
      wakePreviewRef.current = null;
      cancelAnimationFrame(frame);
      clearTimeout(idleTimer);
      clearTimeout(intro);
      removeEventListener("keydown", onKey);
      sfxPlaying.current.forEach((a) => a.pause());
    };
  }, []);

  const saved = { bgVideo, engine, elVoice, msgSound, typingColors, cuts, name, script, isManual, scriptImages, who, draft, anim, bg, avatar, avatarSource, avatarZoom, avatarOffset, photo, app, os, themes, texts, notificationText, resetLine, noBreaks, bar, header, icons, typing, gui, shortcuts, speed, audioFile, volume, loopAudio, voiceEnabled, p1Voice, p2Voice, voiceVolume, custom, sfx, fonts, voiceDur, extra, activeInspector, tlOpen };
  latest.current = ready ? { ...saved, sequence: imageSequence.current } : null;
  const write = () => {
    if (latest.current) void pack(latest.current).then((data) => put("project", data)).catch(() => setError("Could not save your work in this browser."));
  };
  useEffect(() => {
    const set: Record<string, (v: any) => void> = { bgVideo: setBgVideo, engine: setEngine, elVoice: setElVoice, msgSound: (v: any) => setMsgSound(upgradeSound(v)), typingColors: setTypingColors, cuts: setCuts, bar: setBar, header: setHeader, icons: setIcons, typing: setTyping, gui: setGui, shortcuts: setShortcuts, noBreaks: setNoBreaks, name: setName, script: setScript, isManual: setManual, scriptImages: setScriptImages, who: setWho, draft: setDraft, anim: setAnim, bg: setBg, avatar: setAvatar, avatarSource: setAvatarSource, avatarZoom: setAvatarZoom, avatarOffset: setAvatarOffset, photo: setPhoto, app: setApp, os: setOs, themes: setThemes, texts: setTexts, notificationText: setNotificationText, resetLine: setResetLine, speed: setSpeed, audioFile: setAudioFile, volume: setVolume, loopAudio: setLoopAudio, voiceEnabled: setVoiceEnabled, p1Voice: setP1Voice, p2Voice: setP2Voice, voiceVolume: setVoiceVolume, custom: setCustom, sfx: setSfx, fonts: setFonts, voiceDur: setVoiceDur, extra: setExtra, activeInspector: setActiveInspector, tlOpen: setTlOpen };
    void (async () => {
      for (const key of await savedKeys()) if (typeof key === "string" && key.startsWith("font:")) void new FontFace(key.slice(5), await get(key)).load().then((f) => document.fonts.add(f));
      const data = await unpack(await get("project"));
      if (data) {
        // Migrate old AICut starter values saved in IndexedDB. These saved
        // values override React defaults, so updating useState alone is not enough.
        if (typeof data.name === "string" && /^(?:stacey|stacy)\b/i.test(data.name.trim())) {
          data.name = "Bro";
        }
        if (typeof data.script === "string") {
          data.script = data.script.replace(/\baicut(?:\.pro)?\b/gi, "niteveil.net");
        }
        data.sfx = (data.sfx ?? []).map((v: Sound) => ({ ...v, url: URL.createObjectURL(v.file) }));
        if (data.activeInspector === "export") data.activeInspector = "script";
        // older saves kept manual messages separately: fold them into the script
        if (data.isManual && data.list?.length) {
          data.scriptImages = { ...data.scriptImages };
          data.script = toScript(data.list.map((m: Message, i: number) => {
            if (!m.image) return { p: m.p, t: m.t };
            data.scriptImages[`old${i}`] = m.image;
            return { p: m.p, t: `[image:old${i}]` };
          }));
        }
        if (data.app === "iphone" || data.app === "android") { data.os = data.app; data.app = "messages"; }
        if (data.script) data.script = data.script.replace(/^(\s*)p\s*([12])\s*[:\-]/gim, (_: string, s: string, p: string) => s + (p === "2" ? "You:" : "Other:"));
        for (const key in set) if (key in data) set[key](data[key]);
        imageSequence.current = data.sequence ?? 0;
        if (data.audioFile) setAudioUrl(URL.createObjectURL(data.audioFile));
        if (data.avatarSource) {
          const c = new OffscreenCanvas(data.avatarSource.width, data.avatarSource.height);
          c.getContext("2d")!.drawImage(data.avatarSource, 0, 0);
          setAvatarPreviewUrl(URL.createObjectURL(await c.convertToBlob()));
        }
        for (const words of Object.values(data.fonts ?? {})) for (const [k, f] of Object.entries(words as Record<number, string>)) for (const name of k === "-1" ? Object.values(styleOf({ [-1]: f }).letters ?? {}).flatMap((v) => (v.f ? [v.f] : [])) : [f]) void loadFont(name);
      }
      setReady(true);
    })().catch(() => setError("Saved work could not be loaded, so autosave is off to protect it."));
  }, []);
  useEffect(() => { const timer = setTimeout(write, 550); return () => clearTimeout(timer); }, [ready, ...Object.values(saved)]);
  useEffect(() => {
    const flush = () => write();
    addEventListener("pagehide", flush); document.addEventListener("visibilitychange", flush);
    return () => { removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", flush); };
  }, []);

  const zoomBy = (factor: number, cx = 0, cy = 0) => setView((v) => {
    const z = clamp(v.z * factor, 1, 4), k = z / v.z;
    return z === 1 ? { z, x: 0, y: 0 } : { z, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
  });
  useEffect(() => {
    const el = stage.current!;
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest(".font-menu, textarea")) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const follow = (move: (dx: number, dy: number) => void, e: ReactPointerEvent) => {
    const x = e.clientX, y = e.clientY;
    const go = (m: PointerEvent) => move(m.clientX - x, m.clientY - y);
    const stop = () => { removeEventListener("pointermove", go); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop); };
    addEventListener("pointermove", go); addEventListener("pointerup", stop); addEventListener("pointercancel", stop);
  };

  const current = () => {
    const messages = timelineMessages;
    setError(messages.length ? "" : isManual ? "Add at least one message." : "Start each message with You: or Other:");
    return messages;
  };
  const run = () => { silence(); clock.current.t = 0; clock.current.playing = true; setPlaying(true); };
  const ctx = useMemo(() => mounted ? canvas.current!.getContext("2d")! : null, [mounted]);
  const plan = useMemo(() => ctx ? layout(ctx, timelineMessages, voiceDur, look.resetLine, custom, app) : [], [ctx, timelineMessages, voiceDur, look.resetLine, custom, app]);
  const rows = useMemo(() => plan.map((r, i) => ({ p: timelineMessages[i].p, text: timelineMessages[i].t, segs: r.segs })), [plan, timelineMessages]);
  const timed = useMemo(() => plan.map((r) => r.timed), [plan]);
  timedRef.current = timed;
  // Message sounds are worked out from the messages, so they follow them around the timeline.
  const soundTrack = useMemo(() => Math.max(0, ...sfx.map((v) => v.track + 1)), [sfx]);
  const auto: Sound[] = useMemo(() => rows.flatMap((r, i) => {
    const clip = r.p === 1 ? clip1 : clip2;
    return clip ? [{ ...clip, id: -(i + 1), at: r.segs[0].at + (r.segs[0].typing ?? 0), offset: 0, full: clip.dur, volume: msgSound[`p${r.p}`].volume, track: soundTrack }] : [];
  }), [rows, clip1, clip2, msgSound, soundTrack]);
  const allSounds = useMemo(() => [...sfx, ...auto], [sfx, auto]);
  sfxRef.current = allSounds;
  const endTime = useMemo(() => Math.max(0, ...rows.map((r) => r.segs.reduce((end, v) => Math.max(end, v.end), 0)), ...sfx.map((v) => v.at + v.dur)), [rows, sfx]);
  endRef.current = endTime;
  const vTracks = useMemo(() => Math.max(extra.v, ...rows.map((r) => r.segs.reduce((max, v) => Math.max(max, v.track + 1), 0))), [extra.v, rows]);
  const aTracks = useMemo(() => Math.max(extra.a, ...allSounds.map((v) => v.track + 1)), [extra.a, allSounds]);

  const silence = () => { sfxPlaying.current.forEach((a) => a.pause()); sfxPlaying.current.clear(); };
  const seek = (sec: number) => {
    // Stop playback only once when scrubbing begins; don't repeat audio/state
    // work for every pointermove while the playhead is being dragged.
    if (clock.current.playing) {
      silence();
      clock.current.playing = false;
      setPlaying(false);
    }
    clock.current.t = Math.max(0, Math.min(sec, endRef.current));
    wakePreviewRef.current?.();
  };
  const pause = () => { if (clock.current.playing) { silence(); clock.current.playing = false; setPlaying(false); } };
  const toggle = () => {
    if (clock.current.playing) { pause(); return; }
    if (clock.current.t >= endRef.current - 0.05) clock.current.t = 0;
    clock.current.playing = true; setPlaying(true); setPicked([]);
  };
  const remember = () => {
    past.current.push(snapRef.current); future.current = [];
    if (past.current.length > 60) past.current.shift();
  };
  const travel = (from: Snap[], to: Snap[]) => {
    const s = from.pop();
    if (!s) return;
    to.push(snapRef.current); snapRef.current = s;
    silence(); setScript(s.script); setCustom(s.custom); setSfx(s.sfx); setFonts(s.fonts); setVoiceDur(s.voiceDur); setCuts(s.cuts); setPicked([]);
  };
  const undo = () => travel(past.current, future.current);
  const redo = () => travel(future.current, past.current);
  const setClipSpeed = (targets: Pick[], rate: number) => {
    const set = new Set(targets.map(keyOf));
    remember();
    setCustom(Object.fromEntries(rows.map((r, i) => [i, r.segs.map((v, s) => (set.has(`m${i}-${s}`) ? { ...v, rate, end: v.at + ((v.end - v.at) * (v.rate ?? 1)) / rate } : v))])));
    setSfx((l) => l.map((v) => { if (!set.has(`s${v.id}`)) return v; const k = (v.rate ?? 1) / rate; return { ...v, rate, dur: v.dur * k, offset: v.offset * k, full: v.full * k }; }));
  };
  const copyOf = (c: Change): Copy => {
    const base = { at: c.at, len: c.len, track: c.track };
    if (c.pick.kind === "sound") { const id = c.pick.id; return { ...base, sound: { ...sfx.find((v) => v.id === id)!, offset: c.offset } }; }
    const b = blocks[textBlock(c.pick.i)];
    return { ...base, rate: rows[c.pick.i].segs[c.pick.s].rate, typing: rows[c.pick.i].segs[c.pick.s].typing, msg: { p: b.p, t: b.t, fonts: fonts[c.pick.i] } };
  };
  const addCopies = (copies: Copy[]) => {
    if (!copies.length) return;
    remember();
    const segs: Record<number, Seg[]> = Object.fromEntries(rows.map((r, i) => [i, r.segs]));
    const sounds = [...sfx], added: Block[] = [], nextFonts = { ...fonts }, picks: Pick[] = [];
    let index = blocks.filter(isMessage).length;
    copies.forEach((c, k) => {
      let track = c.track;
      const clash = (at: number, end: number) => at < c.at + c.len - 0.01 && c.at < end - 0.01;
      if (c.msg) {
        while (Object.values(segs).some((l) => l.some((v) => v.track === track && clash(v.at, v.end)))) track++;
        segs[index] = [{ at: c.at, end: c.at + c.len, track, rate: c.rate, typing: c.typing }];
        if (c.msg.fonts) nextFonts[index] = c.msg.fonts;
        added.push({ p: c.msg.p, t: c.msg.t }); picks.push({ kind: "msg", i: index++, s: 0 });
      } else {
        while (sounds.some((v) => v.track === track && clash(v.at, v.at + v.dur))) track++;
        const id = Date.now() + k;
        sounds.push({ ...c.sound!, id, at: c.at, dur: c.len, track, voice: undefined }); picks.push({ kind: "sound", id });
      }
    });
    setCustom(segs); setSfx(sounds); setFonts(nextFonts);
    if (added.length) setScript(toScript([...blocks, ...added]));
    setPicked(picks);
  };
  const copyPicks = () => {
    const set = new Set(picked.map(keyOf));
    clipboard.current = [
      ...rows.flatMap((r, i) => r.segs.flatMap((v, s) => (set.has(`m${i}-${s}`) ? [copyOf({ pick: { kind: "msg", i, s }, at: v.at, len: v.end - v.at, track: v.track, offset: 0 })] : []))),
      ...sfx.flatMap((v) => (set.has(`s${v.id}`) ? [copyOf({ pick: { kind: "sound", id: v.id }, at: v.at, len: v.dur, track: v.track, offset: v.offset })] : [])),
    ];
  };
  const paste = () => {
    const first = Math.min(...clipboard.current.map((c) => c.at));
    addCopies(clipboard.current.map((c) => ({ ...c, at: clock.current.t + c.at - first })));
  };
  const setPitch = async (id: number, pitch: number) => {
    const sound = sfx.find((v) => v.id === id);
    if (!sound) return;
    try {
      const orig = sound.orig ?? sound.file;
      const file = pitch ? await (await import("@/lib/pitch")).shiftPitch(orig, pitch) : orig;
      remember(); silence();
      setSfx((l) => l.map((v) => (v.id === id ? { ...v, pitch, orig, file, url: URL.createObjectURL(file) } : v)));
    } catch { setError("Could not change the pitch of that sound."); }
  };
  // dragging a row in the Manual list: the others slide aside as you go
  const dragBubble = (e: ReactPointerEvent<HTMLLIElement>, from: number) => {
    const target = e.target as HTMLElement, area = target.closest("textarea");
    if (e.button !== 0 || target.closest("button") || (area && area === document.activeElement)) return;
    e.preventDefault();
    const li = e.currentTarget, list = li.parentElement!, items = Array.from(list.children) as HTMLElement[];
    const mids = items.map((v) => v.offsetTop + v.offsetHeight / 2), h = li.offsetHeight + 8;
    const startY = e.clientY, startScroll = list.scrollTop;
    let y = startY, to = from, dy = 0, frame = 0;
    const update = () => {
      const r = list.getBoundingClientRect();
      if (y < r.top + 30) list.scrollTop -= 7; else if (y > r.bottom - 30) list.scrollTop += 7;
      dy = y - startY + list.scrollTop - startScroll;
      const mid = mids[from] + dy;
      to = mids.reduce((best, m, i) => (Math.abs(m - mid) < Math.abs(mids[best] - mid) ? i : best), from);
      setLift({ from, to, dy, h });
      frame = requestAnimationFrame(update);
    };
    const move = (m: PointerEvent) => { y = m.clientY; if (!frame && Math.abs(y - startY) > 5) update(); };
    const stop = (u: PointerEvent) => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop);
      cancelAnimationFrame(frame); setLift(null);
      if (!frame) { area?.focus(); return; }
      if (u.type === "pointercancel" || to === from) return;
      const rest = mids[from] + dy - mids[to];
      const msg = (i: number) => blocks.slice(0, i).filter(isMessage).length;
      if (isMessage(blocks[from]) && isMessage(blocks[to])) reorder(msg(from), msg(to));
      else { const next = [...blocks]; next.splice(to, 0, ...next.splice(from, 1)); remember(); setScript(toScript(next)); }
      requestAnimationFrame(() => list.children[to]?.animate([{ transform: `translateY(${rest}px)` }, { transform: "none" }], { duration: 180, easing: "ease-out" }));
    };
    addEventListener("pointermove", move); addEventListener("pointerup", stop); addEventListener("pointercancel", stop);
  };
  const setClipTyping = (targets: Pick[], seconds: number) => {
    const set = new Set(targets.map(keyOf));
    remember();
    setCustom(Object.fromEntries(rows.map((r, i) => [i, r.segs.map((v, s) => (set.has(`m${i}-${s}`) ? { ...v, typing: seconds } : v))])));
  };
  const onDrag = (d: { from: number; over: number; y: number } | null) => {
    const old = dragRef.current;
    if (!d && old && old.from !== old.over) {
      const order = timelineMessages.map((_, i) => i);
      order.splice(old.over, 0, ...order.splice(old.from, 1));
      const pos = posRef.current;
      posRef.current = new Map(order.flatMap((o, i) => (pos.has(o) ? [[i, pos.get(o)!] as [number, number]] : [])));
    }
    dragRef.current = d;
  };
  const moveClips = (changes: Change[]) => {
    const by = new Map(changes.map((c) => [keyOf(c.pick), c]));
    // clips pushed onto a busy track swap with what was there, so they never stack
    const swaps = changes.flatMap((c) => {
      if (c.pick.kind !== "msg") return [];
      const from = rows[c.pick.i].segs[c.pick.s].track;
      return from === c.track ? [] : [{ ...c, from }];
    });
    remember();
    setCustom(Object.fromEntries(rows.map((r, i) => [i, r.segs.map((v, s) => {
      const c = by.get(`m${i}-${s}`);
      if (c) return { ...v, at: c.at, end: c.at + c.len, track: c.track };
      const w = swaps.find((o) => o.track === v.track && o.at < v.end - 0.01 && v.at < o.at + o.len - 0.01);
      return w ? { ...v, track: w.from } : v;
    })])));
    setSfx((l) => l.map((v) => { const c = by.get(`s${v.id}`); return c ? { ...v, at: c.at, dur: c.len, offset: c.offset, track: c.track } : v; }));
  };
  const setSound = (sound: Sound) => { remember(); setSfx((l) => l.map((v) => (v.id === sound.id ? sound : v))); };
  const slice = (t: number, hit: (key: string) => boolean, edge: number) => {
    const inside = (a: number, b: number) => t > a + edge && t < b - edge;
    const segHit = rows.some((r, i) => r.segs.some((v, s) => hit(`m${i}-${s}`) && inside(v.at, v.end)));
    const soundHit = sfx.some((v) => hit(`s${v.id}`) && inside(v.at, v.at + v.dur));
    if (!segHit && !soundHit) return;
    remember(); setPicked([]);
    if (segHit) setCustom(Object.fromEntries(rows.map((r, i) => [i, r.segs.flatMap((v, s) => (hit(`m${i}-${s}`) && inside(v.at, v.end) ? [{ ...v, end: t }, { ...v, at: t, typing: 0 }] : [v]))])));
    setSfx((l) => l.flatMap((o, k) => { const first = t - o.at; return hit(`s${o.id}`) && inside(o.at, o.at + o.dur) ? [{ ...o, dur: first }, { ...o, id: Date.now() + k, at: t, offset: o.offset + first, dur: o.dur - first }] : [o]; }));
  };
  const cutAt = (target: Pick, at: number) => slice(at, (k) => k === keyOf(target), 0.08);
  // cuts the selected clips, or every clip under the playhead when nothing is selected
  const split = () => {
    const set = new Set(picked.map(keyOf));
    slice(clock.current.t, (k) => !set.size || set.has(k), 0.08);
  };
  const remove = () => {
    if (!picked.length) return;
    const set = new Set(picked.map(keyOf));
    remember(); setPicked([]);
    const left = rows.map((r, i) => r.segs.filter((_, s) => !set.has(`m${i}-${s}`)));
    // a message with no clips left is removed
    const gone = new Set(left.flatMap((segs, i) => (segs.length ? [] : [i])));
    const blocks = blocksOf(script);
    let n = -1;
    dropData(gone, Object.fromEntries(left.map((segs, i) => [i, segs])), set);
    if (gone.size) setScript(toScript(blocks.filter((b) => !(isMessage(b) && gone.has(++n)))));
  };
  // messages are numbered by position, so renumber what belongs to them
  const dropData = (gone: Set<number>, segs: Record<number, Seg[]>, deleted = new Set<string>()) => {
    const index = (i: number) => i - [...gone].filter((g) => g < i).length;
    const shift = <T,>(o: Record<number, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => !gone.has(+k)).map(([k, v]) => [index(+k), v])) as Record<number, T>;
    if (gone.size) { setFonts(shift(fonts)); setVoiceDur(voiceDur.filter((_, k) => !gone.has(k))); }
    setCustom(shift(segs));
    setSfx((l) => l.filter((v) => !deleted.has(`s${v.id}`) && !(v.voice !== undefined && gone.has(v.voice))).map((v) => (v.voice !== undefined ? { ...v, voice: index(v.voice) } : v)));
  };
  const isMessage = (b: Block) => !!b.t.trim();
  const editBlock = (i: number, patch: Partial<Block>) => setScript(toScript(blocks.map((b, k) => (k === i ? { ...b, ...patch } : b))));
  const removeBlock = (i: number) => {
    remember(); setPicked([]);
    if (isMessage(blocks[i])) dropData(new Set([blocks.slice(0, i).filter(isMessage).length]), custom);
    setScript(toScript(blocks.filter((_, k) => k !== i)));
  };
  const addBlock = (t: string) => {
    remember(); setError("");
    const at = Math.max(0, clock.current.t), end = Math.max(endRef.current, at + 2.5), index = blocks.filter(isMessage).length;
    let track = 0;
    while (rows.some((r) => r.segs.some((v) => v.track === track && at < v.end - 0.01 && v.at < end))) track++;
    // messages that lasted to the end keep lasting to the new end
    setCustom({ ...Object.fromEntries(rows.map((r, i) => [i, r.segs.map((v) => (v.end >= endRef.current - 0.01 ? { ...v, end } : v))])), [index]: [{ at, end, track }] });
    setScript(toScript([...blocks, { p: who, t }]));
    silence(); clock.current.playing = false; setPlaying(false); clock.current.t = at + 1;
  };
  const textBlock = (msg: number) => blocks.map((b, i) => (isMessage(b) ? i : -1)).filter((i) => i >= 0)[msg];
  const valueOf = (z: Zone) => {
    if (z.key === "name") return name;
    if (z.key === "badge") return notificationText;
    if (z.key === "status" || z.key === "date" || z.key === "notice" || z.key === "time") return texts[z.key];
    const b = blocks[textBlock(z.msg!)];
    return b && !/^\s*\[image:[\w-]+\]\s*$/.test(b.t) ? b.t : null;
  };
  const onText = (z: Zone, value: string) => {
    if (value === valueOf(z)) return;
    if (z.key === "name") setName(value);
    else if (z.key === "badge") setNotificationText(value);
    else if (z.key === "status" || z.key === "date" || z.key === "notice" || z.key === "time") setTexts({ ...texts, [z.key]: value });
    else if (z.key === "msg") {
      const i = textBlock(z.msg!);
      if (!value.trim()) removeBlock(i);
      else { remember(); editBlock(i, { t: value }); }
    }
  };
  // timing stays with the position, so the message takes over the earlier or later slot
  const reorder = (from: number, to: number) => {
    const order = timelineMessages.map((_, i) => i);
    order.splice(to, 0, ...order.splice(from, 1));
    const full = blocks.map((b, i) => ({ b, i })).filter((v) => isMessage(v.b));
    const next = [...blocks];
    order.forEach((old, i) => { next[full[i].i] = full[old].b; });
    remember(); setPicked([]);
    setScript(toScript(next));
    setFonts(Object.fromEntries(order.flatMap((old, i) => (fonts[old] ? [[i, fonts[old]]] : []))));
    setVoiceDur(order.map((old) => voiceDur[old] ?? 0));
    setSfx((l) => l.map((v) => { if (v.voice === undefined) return v; const i = order.indexOf(v.voice); return i < 0 || i === v.voice ? v : { ...v, voice: i, at: rows[i].segs[0].at + (rows[i].segs[0].typing ?? 0) }; }));
  };
  const wipeText = () => {
    remember(); setPicked([]); silence();
    clock.current.t = 0; clock.current.playing = false; setPlaying(false);
    setScript(""); setCustom({}); setFonts({}); setVoiceDur([]); setDraft("");
    setSfx((l) => l.filter((v) => v.voice === undefined));
  };
  const addSound = async (file: File) => {
    const context = new AudioContext();
    try {
      const data = await context.decodeAudioData(await file.arrayBuffer());
      const at = clock.current.t;
      let track = 0;
      while (sfx.some((v) => v.track === track && at < v.at + v.dur && v.at < at + data.duration)) track++;
      remember();
      setSfx((l) => [...l, { id: Date.now(), name: file.name, file, url: URL.createObjectURL(file), at, track, offset: 0, dur: data.duration, full: data.duration, volume: 0.8, peaks: peaksOf(data.getChannelData(0), Math.min(1500, Math.ceil(data.duration * 25))) }]);
    } catch { setError("That audio file could not be read. Try MP3, WAV or M4A."); }
    finally { await context.close(); }
  };
  const [trimming, setTrimming] = useState(false);
  // cuts the silence out of the selected audio (or all of it), then closes the gaps
  const trimSilence = async () => {
    const chosen = new Set(picked.map(keyOf)), any = sfx.some((v) => chosen.has(`s${v.id}`));
    setTrimming(true); setError("");
    const context = new AudioContext();
    try {
      let id = Date.now();
      const next: Sound[] = [];
      for (const s of sfx) {
        if (any && !chosen.has(`s${s.id}`)) { next.push(s); continue; }
        const audio = await context.decodeAudioData(await s.file.arrayBuffer()), rate = s.rate ?? 1;
        // clip times are timeline seconds, so a sped-up clip covers more of the file
        const parts = talking(audio.getChannelData(0), audio.sampleRate, s.offset * rate, (s.offset + s.dur) * rate);
        if (!parts.length) { next.push(s); continue; }
        let at = s.at;
        parts.forEach(([a, b], k) => { next.push({ ...s, id: k ? id++ : s.id, at, offset: a / rate, dur: (b - a) / rate }); at += (b - a) / rate + 0.03; });
      }
      // messages with a voice are retimed so each one lasts as long as its line now does
      const length = (i: number) => { const l = next.filter((v) => v.voice === i); return l.length ? Math.max(...l.map((v) => v.at + v.dur)) - Math.min(...l.map((v) => v.at)) : 0; };
      const order = rows.map((r, i) => ({ i, at: r.segs[0]?.at ?? 0, typing: r.segs[0]?.typing ?? 0 })).sort((a, b) => a.at - b.at);
      const end = Math.max(0, ...rows.flatMap((r) => r.segs.map((v) => v.end)));
      const knots: [number, number][] = [];
      let now = order[0]?.at ?? 0;
      order.forEach((m, k) => {
        knots.push([m.at, now]);
        const after = order[k + 1]?.at ?? end, len = length(m.i);
        now += len ? m.typing + len + (order[k + 1] ? 0.2 : 1) : after - m.at;
      });
      knots.push([end, now]);
      const map = (t: number) => {
        const k = knots.findIndex(([o]) => o > t);
        if (k === 0) return t;
        if (k < 0) return t - end + now;
        const [a, b] = knots[k - 1], [c, d] = knots[k];
        return b + ((t - a) / (c - a)) * (d - b);
      };
      const voiced = next.some((v) => v.voice !== undefined);
      remember(); silence(); setPicked([]);
      if (voiced) {
        const shift = new Map(order.map((m, k) => { const own = next.filter((v) => v.voice === m.i); return [m.i, own.length ? knots[k][1] + m.typing - Math.min(...own.map((v) => v.at)) : 0]; }));
        setCustom(Object.fromEntries(rows.map((r, i) => [i, r.segs.map((v) => ({ ...v, at: map(v.at), end: map(v.end) }))])));
        setCuts((list) => list.map((c) => ({ ...c, at: map(c.at) })));
        setSfx(next.map((v) => (v.voice === undefined ? v : { ...v, at: v.at + (shift.get(v.voice) ?? 0) })));
      } else setSfx(next);
    } catch { setError("Could not read one of those audio clips."); }
    finally { await context.close(); setTrimming(false); }
  };
  const makeVoices = async () => {
    setVoiceBusy(true); setError("");
    try {
      const spoken = await prepareSpeechClips(timelineMessages);
      const lengths = timelineMessages.map((_, i) => spoken.find((v) => v.messageIndex === i)?.duration ?? 0);
      const next = layout(canvas.current!.getContext("2d")!, timelineMessages, lengths, look.resetLine, custom, app);
      const made: Sound[] = spoken.map((v) => {
        const file = new File([wav(v.samples, v.sampleRate)], `Voice ${v.messageIndex + 1}.wav`, { type: "audio/wav" });
        return { id: Date.now() + v.messageIndex, name: file.name, file, url: URL.createObjectURL(file), at: next[v.messageIndex].timed.at / 1000, track: 0, offset: 0, dur: v.duration, full: v.duration, volume: voiceVolume, voice: v.messageIndex, peaks: peaksOf(v.samples, Math.ceil(v.duration * 25)) };
      });
      remember();
      setVoiceDur(lengths);
      setSfx((l) => [...made, ...l.filter((v) => v.voice === undefined).map((v) => (v.track === 0 ? { ...v, track: 1 } : v))]);
    } catch (e) { setError(e instanceof Error ? `AI voiceover: ${e.message}` : "Voice generation failed."); }
    setVoiceBusy(false);
  };
  const setFont = (msg: number, words: number[], font: string) => {
    remember();
    setFonts((f) => ({ ...f, [msg]: { ...f[msg], ...Object.fromEntries(words.map((w) => [w, font])) } }));
  };
  keys.current = (e) => {
    const el = e.target as HTMLElement;
    if (exportOpen) { if (e.key === "Escape") setExportOpen(false); return; }
    if (el.closest("textarea, select, input:not([type=range])")) return;
    if (document.querySelector(".sc-back")) return;
    const combo = comboOf(e), action = Object.keys(shortcuts).find((id) => shortcuts[id].includes(combo));
    if (!action || (action === "copy" && !picked.length) || (action === "paste" && (!tlOpen || !clipboard.current.length))) return;
    e.preventDefault();
    if (action === "play") { el.blur(); if (!e.repeat) toggle(); }
    else ({ split, razor: () => setRazor(true), select: () => setRazor(false), delete: remove, undo, redo, copy: copyPicks, paste } as Record<string, () => void>)[action]?.();
  };
  const openMenu = (e: { clientX: number; clientY: number; preventDefault: () => void }) => {
    e.preventDefault(); pause();
    const r = canvas.current!.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * 462, py = ((e.clientY - r.top) / r.height) * 822;
    const scratch = document.createElement("canvas"); scratch.width = 1080; scratch.height = 1920;
    const found: Zone[] = [], words: Hit[] = [];
    draw(scratch.getContext("2d")!, timedRef.current, Math.min(clock.current.t, endRef.current - 0.001) * 1000, lookRef.current, words, found);
    const z = found.find((v) => px >= v.x && px <= v.x + v.w && py >= v.y && py <= v.y + v.h && ["icon", "badge", "msg"].includes(v.key));
    styled.current = false;
    if (!z) return;
    if (z.key !== "msg") { setIconPop({ id: z.id ?? "badge", x: e.clientX, y: e.clientY }); return; }
    // the menu opens with exactly the marked words selected
    const hit = words.find((w) => w.msg === z.msg && px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h), m = marked.current;
    const lo = m ? Math.min(m.from, m.to) : 0, hi = m ? Math.max(m.from, m.to) : 0;
    const chosen = m && m.msg === z.msg && (!hit || (hit.ch >= lo && hit.ch <= hi)) ? [lo, hi] : hit ? [hit.ch, hit.ch] : null;
    setMenu({ x: e.clientX, y: e.clientY, msg: z.msg!, range: chosen ? [chosen[0], chosen[1]] : undefined });
  };
  const setStyle = (msg: number, style: MsgStyle) => {
    if (!styled.current) { remember(); styled.current = true; }
    setFonts((f) => ({ ...f, [msg]: { ...f[msg], [-1]: JSON.stringify(style) } }));
  };
  // a message added on the timeline takes its look from the previous one on the same side
  const addAt = (p: Side, t: string, at: number, wanted: number) => {
    remember(); setError("");
    const index = blocks.filter(isMessage).length, end = Math.max(at + 2.5, endRef.current);
    const same = rows.map((r, i) => ({ i, p: r.p, at: r.segs[0].at, rate: r.segs[0].rate })).filter((v) => v.p === p).sort((a, b) => a.at - b.at);
    const prev = same.filter((v) => v.at <= at).pop() ?? same[0];
    let track = wanted;
    while (rows.some((r) => r.segs.some((v) => v.track === track && at < v.end - 0.01 && v.at < end))) track++;
    setCustom({ ...Object.fromEntries(rows.map((r, i) => [i, r.segs])), [index]: [{ at, end, track, rate: prev?.rate }] });
    const old = prev ? fonts[prev.i] : undefined;
    if (old) {
      const style = styleOf(old), letter = Object.values(style.letters ?? {})[0], word = Object.entries(old).find(([k]) => +k >= 0)?.[1];
      const next: Record<number, string> = word ? Object.fromEntries(t.split(/\s+/).map((_, i) => [i, word])) : {};
      next[-1] = JSON.stringify({ bg: style.bg, letters: letter && Object.fromEntries(Array.from(t.replace(/\s+/g, "")).map((_, i) => [i, letter])) });
      setFonts({ ...fonts, [index]: next });
    }
    setScript(toScript([...blocks, { p, t }]));
  };
  const playTimelineFrom = (index: number) => {
    const messages = timelineMessages;
    if (!messages.length) return;
    setActiveTimelineIndex(index);
    void playWithVoices(messages, index);
  };
  const changeSpeed = (nextSpeed: number) => {
    const now = performance.now();
    story.current.elapsed += Math.max(0, now - story.current.start) * story.current.speed;
    story.current.start = now;
    story.current.speed = nextSpeed;
    speedRef.current = nextSpeed;
    
    setSpeed(nextSpeed);
  };
  const tab = (manual: boolean) => { setManual(manual); setError(""); };

  const pick = async (file: File | undefined, set: (image: ImageBitmap) => void) => {
    if (!file) return;
    try { set(await createImageBitmap(file)); setError(""); }
    catch { setError("That image could not be read. Try a PNG or JPG."); }
  };

  const chooseAvatar = async (file: File | undefined) => {
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      setAvatarSource(bitmap);
      setAvatarPreviewUrl(URL.createObjectURL(file));
      setAvatarZoom(1);
      setAvatarOffset({ x: 0, y: 0 });
      setAvatarCropOpen(true);
      setError("");
    } catch { setError("That image could not be read. Try a PNG or JPG."); }
  };

  const applyAvatarCrop = async () => {
    if (!avatarSource) return;
    const sourceSide = Math.min(avatarSource.width, avatarSource.height);
    const cropSide = sourceSide / avatarZoom;
    const baseX = (avatarSource.width - sourceSide) / 2;
    const baseY = (avatarSource.height - sourceSide) / 2;
    const movementScale = sourceSide / (176 * avatarZoom);
    const sx = clamp(baseX + (sourceSide - cropSide) / 2 - avatarOffset.x * movementScale, 0, avatarSource.width - cropSide);
    const sy = clamp(baseY + (sourceSide - cropSide) / 2 - avatarOffset.y * movementScale, 0, avatarSource.height - cropSide);
    const output = document.createElement("canvas");
    output.width = 512; output.height = 512;
    const context = output.getContext("2d");
    if (!context) { setError("Could not crop that picture."); return; }
    context.drawImage(avatarSource, sx, sy, cropSide, cropSide, 0, 0, 512, 512);
    setAvatar(await createImageBitmap(output));
    setAvatarCropOpen(false);
  };

  const startAvatarDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    avatarDrag.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, offsetX: avatarOffset.x, offsetY: avatarOffset.y };
  };

  const moveAvatarDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = avatarDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const maxShift = (avatarZoom - 1) * 88;
    setAvatarOffset({
      x: clamp(drag.offsetX + event.clientX - drag.clientX, -maxShift, maxShift),
      y: clamp(drag.offsetY + event.clientY - drag.clientY, -maxShift, maxShift),
    });
  };

  const finishAvatarDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (avatarDrag.current?.pointerId === event.pointerId) avatarDrag.current = null;
  };

  // moves by how far the cursor travels, so pressing never makes the line jump
  const dragResetLine = (e: ReactPointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.button !== 0) return;
    let last = 0, value = resetLine;
    follow((_, dy) => {
      value = clamp(value + ((dy - last) / canvas.current!.getBoundingClientRect().height) * 822, 300, 790);
      last = dy; setResetLine(Math.round(value));
    }, e);
  };

  const addManualImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      const id = `img${++imageSequence.current}`;
      setScriptImages((all) => ({ ...all, [id]: image }));
      addBlock(`[image:${id}]`);
    } catch { setError("That image could not be read. Try a PNG or JPG."); }
  };

  const openScriptImagePicker = (side: Side) => {
    scriptCursor.current = scriptInput.current?.selectionStart ?? script.length;
    (side === 1 ? p1ImageInput : p2ImageInput).current?.click();
  };

  const addScriptImage = async (file: File | undefined, side: Side) => {
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      const id = `img${++imageSequence.current}`;
      setScriptImages((current) => ({ ...current, [id]: image }));
      setScript((current) => {
        const cursor = Math.max(0, Math.min(scriptCursor.current, current.length));
        const lineEnd = current.indexOf("\n", cursor);
        const at = lineEnd < 0 ? current.length : lineEnd;
        const before = current.slice(0, at).trimEnd();
        const after = current.slice(at).trimStart();
        const marker = `${side === 2 ? "You" : "Other"}: [image:${id}]`;
        return `${before}${before ? "\n" : ""}${marker}${after ? "\n" + after : ""}`;
      });
      setError("");
    } catch {
      setError("That image could not be read. Try a PNG or JPG.");
    }
  };

  const chooseAudio = (file: File | undefined) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("audio/")) { setError("Choose an audio file."); return; }
    const nextUrl = URL.createObjectURL(file);
    audioPlayer.current?.pause();
    setAudioUrl(nextUrl);
    setAudioFile(file);
    setError("");
  };

  const removeAudio = () => {
    audioPlayer.current?.pause();
    setAudioFile(null);
    setAudioUrl("");
  };

  const previewVoice = async (side: Side) => {
    const voice = voiceFor(side);
    setVoiceBusy(true);
    setVoiceStatus("Testing voice…");
    try {
      getVoiceContext();
      stopVoicePlayback();
      const audio = await speech(engine, elKey, voice, "Hey! How are you?", setVoiceStatus);
      speakClip(audio);
      setVoiceStatus("Playing test");
    } catch (error) {
      setVoiceStatus("Voice preview failed.");
      setError(error instanceof Error ? `AI voiceover: ${error.message}` : "AI voice preview failed.");
    } finally {
      setVoiceBusy(false);
    }
  };

  const download = async (label: string, job: (messages: Message[], look: Look, progress: (p: number) => void, settings?: ExportSettings) => Promise<void>) => {
    const messages = current();
    if (!messages.length) return;
    pause(); exporting.current = true;
    setBusy(`Making ${label}…`);
    let speechClips: SpeechClip[] = [];
    try {
      if (false as boolean) {
        setVoiceBusy(true);
        setBusy("Preparing AI voiceover…");
        speechClips = await prepareSpeechClips(messages);
        setVoiceBusy(false);
      }
      const settings: ExportSettings = { speed, audioFile, volume, loopAudio, speechClips, voiceVolume, sfx: allSounds, timed: timedRef.current, end: endRef.current * 1000 };
      await job(messages, look, (p) => setBusy(`Making ${label}… ${p}%`), { ...settings, video: bg === "video" ? bgVideo : undefined });
    } catch (e) {
      setVoiceBusy(false);
      setError(e instanceof Error ? e.message : "The download failed.");
    }
    exporting.current = false;
    setBusy("");
  };

  return (
    <div className="studio-app">
      <main className="studio-grid">
        <div className="settings-shell">
          <nav className="category-rail" aria-label="Settings categories">
            <div className="category-rail-mark">✦</div>
            {SETTINGS_CATEGORIES.map((category) => (
              <button key={category.id} type="button" className={activeInspector === category.id ? "category-active" : ""}
                aria-current={activeInspector === category.id ? "page" : undefined}
                aria-label={`${category.label}: ${category.hint}`} title={category.label}
                onClick={() => setActiveInspector(category.id)}>
                <span className="category-icon"><RailIcon id={category.id} /></span>
                <span className="category-label">{category.label}</span>
              </button>
            ))}
            <div className="category-rail-bottom"><span className="rail-status-dot" /></div>
          </nav>
        <aside className="studio-panel inspector-panel" hidden={activeInspector === "script"}>
          <PanelHero key={activeInspector} icon={<RailIcon id={activeInspector} />} title={SETTINGS_CATEGORIES.find((c) => c.id === activeInspector)?.label ?? ""} hint={SETTINGS_CATEGORIES.find((c) => c.id === activeInspector)?.hint ?? ""} />

          {activeInspector === "profile" && (
            <div className="inspector-content">
              <fieldset className="setting-group">
                <legend><Contact size={15} />Contact identity</legend>
                <p className="setting-description">This is the name and picture shown in the conversation header.</p>
                <div className="profile-card">
                  {avatarPreviewUrl ? <img className="profile-avatar" src={avatarPreviewUrl} alt="Contact avatar" /> : <div className="profile-avatar profile-avatar-placeholder">S</div>}
                  <div className="profile-card-copy"><strong>{name || "Unnamed contact"}</strong><span>Conversation contact</span></div>
                </div>
                <label className="control-label" htmlFor="contact-name">CONTACT NAME</label>
                <input id="contact-name" className="text-field contact-name" value={name} onChange={(e) => setName(e.target.value)} />
                <div className="profile-actions">
                  <label className="secondary-button profile-upload">
                    <input type="file" accept="image/*" onChange={(e) => { void chooseAvatar(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                    <span>＋</span> Change photo
                  </label>
                  {avatarSource && <button type="button" className="text-button" onClick={() => setAvatarCropOpen(true)}>Adjust crop ↗</button>}
                </div>
              </fieldset>
              <fieldset className="setting-group">
                <legend><Bell size={15} />Header badge</legend>
                <label className="control-label" htmlFor="notification-text">BACK BUTTON NOTIFICATION</label>
                <input id="notification-text" className="text-field" type="text" placeholder="213, 9+, NEW" value={notificationText} onChange={(e) => setNotificationText(e.target.value)} />
                <p className="setting-description">Use a number, a short label, or leave empty to hide it.</p>
              </fieldset>
            </div>
          )}

          {activeInspector === "look" && (
            <div className="inspector-content">
              <fieldset className="setting-group">
                <legend><Smartphone size={15} />Phone</legend>
                <div className="os-switch">
                  <button type="button" aria-pressed={os === "iphone"} onClick={() => setOs("iphone")}><Apple size={24} />iPhone</button>
                  <button type="button" aria-pressed={os === "android"} onClick={() => setOs("android")}><Bot size={24} />Android</button>
                </div>
              </fieldset>
              <fieldset className="setting-group">
                <legend><MessageCircle size={15} />Chat app</legend>
                <div className="phone-style-grid">
                  {(Object.keys(APPS) as Look["app"][]).map((key) => { const Icon = APP_ICONS[key]; return (
                    <button key={key} className={app === key ? "phone-style-active" : ""} aria-pressed={app === key} onClick={() => setApp(key)}>
                      <span className={`app-icon app-${key}`}><Icon size={19} /></span><strong>{APPS[key]}</strong>
                    </button>
                  ); })}
                </div>
              </fieldset>
              <fieldset className="setting-group">
                <legend><SwatchBook size={15} />{APPS[app]} themes</legend>
                <div className="theme-grid">
                  {THEMES[app][os].map((t) => { const on = (["p1", "p2", "chat", "head", "control"] as const).every((k) => t[k] === colors[k]); return (
                    <button key={t.label} type="button" className={`theme-card ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setThemes({ ...themes, [themeKey]: t })}>
                      <span className="mini" style={{ background: t.chat }}><i style={{ background: t.head }} /><i style={{ background: t.p1 }} /><i style={{ background: t.p2 }} /></span>{t.label}
                    </button>
                  ); })}
                </div>
              </fieldset>
              <TopBarSettings bar={bar} setBar={setBar} header={header} setHeader={setHeader} icons={icons} setIcons={setIcons} />

              <fieldset className="setting-group">
                <legend><Droplet size={15} />Custom colors</legend>
                <ColorPanel colors={colors} set={setColor} />
              </fieldset>

              <fieldset className="setting-group">
                <legend><Wallpaper size={15} />Background</legend>
                <div className="background-options">
                  {(Object.keys(BACKGROUNDS) as Look["bg"][]).map((key) => (
                    <button key={key} className={bg === key ? "background-active" : ""} aria-pressed={bg === key} onClick={() => setBg(key)}><span className={`background-swatch background-${key}`} />{BACKGROUNDS[key]}</button>
                  ))}
                </div>
                {bg === "video" && <>
                  {videos.length > 0 && <div className="x-seg x-two">{videos.map((name, i) => <button key={name} type="button" aria-pressed={bgVideo === `/backgrounds/${name}`} onClick={() => setBgVideo(`/backgrounds/${name}`)}>Gameplay {i + 1}</button>)}</div>}
                  <label className="file-drop compact-file-drop"><input type="file" accept="video/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) setBgVideo(file); e.currentTarget.value = ""; }} /><span>＋</span>{typeof bgVideo === "string" ? "Upload your own video" : bgVideo.name}</label>
                </>}
                {bg === "photo" && <label className="file-drop compact-file-drop"><input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files?.[0], setPhoto); e.currentTarget.value = ""; }} /><span>＋</span>Choose background image</label>}
              </fieldset>
            </div>
          )}

          {activeInspector === "motion" && (
            <div className="inspector-content">
              <fieldset className="setting-group">
                <legend><Sparkles size={15} />Message animation</legend>
                <label className="x-row">Chat window<select className="text-field" value={gui} onChange={(e) => { setGui(e.target.value); lookRef.current = { ...look, gui: e.target.value }; run(); }}>
                  <option value="none">No animation</option><option value="down">Slide down</option><option value="up">Slide up</option><option value="pop">Pop</option><option value="grow">Grow smoothly</option></select></label>
                <p className="setting-description">Pick how each new message enters the screen.</p>
                <div className="animation-grid">
                  {(Object.keys(ANIMS) as Look["anim"][]).map((key) => (
                    <button key={key} className={anim === key ? "animation-active" : ""} aria-pressed={anim === key} onClick={() => { setAnim(key); lookRef.current = { ...look, anim: key }; run(); }}><span className={`mb mb-${key}`} aria-hidden="true"><b>Hey!</b><b>Hi there</b></span>{ANIMS[key]}</button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="setting-group">
                <legend>Wild card transitions</legend>
                <p className="setting-description">Drag them into your GUI in the timeline</p>
                <div className="tr-list">{[["snap", "Sand snap", "🫰"]].map(([id, label, art]) => <button key={id} type="button" draggable onDragStart={(e) => { e.dataTransfer.setData("tr", id); setTlOpen(true); }} onClick={() => { remember(); setCuts(withTransition(cuts, id, clock.current.t)); setTlOpen(true); }}><b>{art}</b>{label}</button>)}</div>
              </fieldset>

              <fieldset className="setting-group">
                <legend>Typing indicator</legend>
                <div className="x-seg">{[["none", "Off"], ["p2", "My messages"], ["p1", "Their messages"], ["both", "Both sides"]].map(([id, label]) => <button key={id} type="button" title={label} aria-label={label} aria-pressed={typing === id} onClick={() => { setTyping(id); setCustom((c) => Object.fromEntries(Object.entries(c).map(([i, l]) => [i, l.map((v) => ({ ...v, typing: undefined }))]))); }}><span className={`ty ty-${id}`}>{(id === "both" ? ["l", "r"] : [id === "p2" ? "r" : id === "p1" ? "l" : "off"]).map((s) => <b key={s} className={s}><i /><i /><i /></b>)}</span></button>)}</div>
                {([["bg", "Bubble color", colors.p1], ["dot", "Dot color", "#ffffff"]] as const).map(([k, n, d]) => <ColorPicker key={k} label={n} value={typingColors[k] ?? d} onChange={(v) => setTypingColors((o) => ({ ...o, [k]: v }))} />)}
                <button type="button" className="subtle-reset" onClick={() => setTypingColors({})}>Match message colors ↺</button>
              </fieldset>

              <MsgSoundPanel value={msgSound} set={setMsgSound} clips={{ p1: clip1, p2: clip2 }} />

              <fieldset className="setting-group speed-setting">
                <div className="speed-setting-head"><legend><Gauge size={15} />Playback speed</legend><output className="speed-output">{speed.toFixed(2)}×</output></div>
                <p className="setting-description">Adjust how quickly messages appear and how fast voices play.</p>
                <input className="speed-slider" id="playback-speed" type="range" min="0.25" max="3" step="0.05" value={speed} aria-label="Playback speed" aria-valuetext={`${speed.toFixed(2)} times speed`}
                  style={{ "--speed-progress": `${((speed - 0.25) / (3 - 0.25)) * 100}%` } as CSSProperties} onChange={(e) => changeSpeed(Number(e.target.value))} />
                <div className="range-labels"><span>0.25×</span><span>1× normal</span><span>3×</span></div>
              </fieldset>

              <fieldset className="setting-group">
                <legend><Scissors size={15} />Conversation page breaks</legend>
                <p className="setting-description">Drag the cyan guide on the preview. Messages crossing it continue on a fresh chat page.</p>
                <label className="nobreak"><input type="checkbox" checked={noBreaks} onChange={(e) => setNoBreaks(e.target.checked)} />No page breaks (chat scrolls up)</label>
                <div className="page-break-readout"><span>Page starts at</span><strong>{noBreaks ? "Off" : `${Math.round(resetLine / 822 * 100)}%`}</strong></div>
                <input className="standard-range" disabled={noBreaks} type="range" min="300" max="790" value={resetLine} aria-label="Page break position" style={{ "--speed-progress": `${((resetLine - 300) / (790 - 300)) * 100}%` } as CSSProperties} onChange={(e) => setResetLine(Number(e.target.value))} />
                <button type="button" className="subtle-reset" onClick={() => setResetLine(680)}>Reset page break position ↺</button>
              </fieldset>
            </div>
          )}

          {activeInspector === "voice" && (
            <div className="inspector-content">
              <fieldset className="setting-group">
                <div className="voice-title-row"><div><legend>AI voiceover</legend><p className="setting-description">Give each speaker a voice. Text messages are spoken automatically.</p></div><label className="switch-control" aria-label="Enable AI voiceover"><input type="checkbox" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} /><span /></label></div>
                {<>
                  <div className="x-seg x-two">{([["local", "Free (on the server)"], ["eleven", "ElevenLabs API"]] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={engine === k} onClick={() => setEngine(k)}>{n}</button>)}</div>
                  {engine === "eleven" && <>
                    <input className="text-field" type="password" placeholder="Paste your ElevenLabs API key" aria-label="ElevenLabs API key" value={elKey} onChange={(e) => { setElKey(e.target.value.trim()); setElList([]); localStorage.setItem("elevenlabs-key", e.target.value.trim()); }} />
                    <button type="button" className="secondary-button" disabled={!elKey} onClick={() => void loadVoices()}>{elList.length ? `${elList.length} voices loaded ↻` : "Load my voices"}</button>
                  </>}
                  <div className="speaker-voice-card speaker-one">
                    <div className="speaker-card-top"><span className="speaker-avatar">O</span><div><strong>Other</strong><small>Left-side messages</small></div><button type="button" className="voice-test-button" onClick={() => void previewVoice(1)} disabled={voiceBusy}>▶ Test</button></div>
                    <label className="control-label" htmlFor="p1-voice">VOICE</label>
                    <select id="p1-voice" className="select-field" value={voiceFor(1)} onChange={(e) => (engine === "eleven" ? setElVoice((o) => ({ ...o, p1: e.target.value })) : setP1Voice(e.target.value))}>{engine === "eleven" ? elList.map((v) => <option key={v.voice_id} value={v.voice_id}>{v.name}</option>) : VOICE_OPTIONS.map((voice) => <option key={voice.id} value={voice.id}>{voice.label}</option>)}</select>
                  </div>
                  <div className="speaker-voice-card speaker-two">
                    <div className="speaker-card-top"><span className="speaker-avatar">Y</span><div><strong>You</strong><small>Right-side messages</small></div><button type="button" className="voice-test-button" onClick={() => void previewVoice(2)} disabled={voiceBusy}>▶ Test</button></div>
                    <label className="control-label" htmlFor="p2-voice">VOICE</label>
                    <select id="p2-voice" className="select-field" value={voiceFor(2)} onChange={(e) => (engine === "eleven" ? setElVoice((o) => ({ ...o, p2: e.target.value })) : setP2Voice(e.target.value))}>{engine === "eleven" ? elList.map((v) => <option key={v.voice_id} value={v.voice_id}>{v.name}</option>) : VOICE_OPTIONS.map((voice) => <option key={voice.id} value={voice.id}>{voice.label}</option>)}</select>
                  </div>
                  <div className="range-setting"><label htmlFor="voice-volume">Voice volume <strong>{Math.round(voiceVolume * 100)}%</strong></label><input className="standard-range" id="voice-volume" type="range" min="0" max="1" step="0.05" value={voiceVolume} onChange={(e) => setVoiceVolume(Number(e.target.value))} /></div>
                  <button type="button" className="play-button" disabled={voiceBusy} onClick={() => void makeVoices()}>{voiceBusy ? "Generating…" : "Generate voices for video"}</button>
                  <div className="voice-engine-note">{engine === "local" ? <><strong>Free, on your server</strong><span>The first line downloads the model to the server. English voices. Finished lines are saved, so they are instant next time.</span></> : <><strong>ElevenLabs Flash</strong><span>Uses your account credits. Your key is kept in this browser and sent only to ElevenLabs. Finished lines are saved and not charged twice.</span></>}</div>
                  <p className="voice-status" role="status">{voiceBusy ? "Preparing voices… " : voiceStatus}</p>
                </>}
              </fieldset>
            </div>
          )}

          {activeInspector === "sound" && (
            <div className="inspector-content">
              <fieldset className="setting-group">
                <legend>Background soundtrack</legend>
                <p className="setting-description">Add music or ambience underneath the conversation.</p>
                <label className="file-drop"><input type="file" accept="audio/*" onChange={(e) => { chooseAudio(e.target.files?.[0]); e.currentTarget.value = ""; }} /><span>♫</span><strong>{audioFile ? "Replace soundtrack" : "Choose audio file"}</strong><small>MP3, WAV, M4A and more</small></label>
                {audioFile && <>
                  <div className="audio-file-row"><span className="audio-file-icon">♫</span><span className="audio-file-name">{audioFile.name}</span><button type="button" className="text-button danger-text" onClick={removeAudio}>Remove</button></div>
                  <div className="range-setting"><label htmlFor="audio-volume">Music volume <strong>{Math.round(volume * 100)}%</strong></label><input className="standard-range" id="audio-volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(Number(e.target.value))} /></div>
                  <label className="check-row"><input type="checkbox" checked={loopAudio} onChange={(e) => setLoopAudio(e.target.checked)} /><span>Loop soundtrack to fill the video</span></label>
                </>}
              </fieldset>
            </div>
          )}

        </aside>
        <aside className="studio-panel script-panel" hidden={activeInspector !== "script"}>
          <PanelHero icon={<MessageCircle size={20} />} title="Conversation" hint="Script and manual edit the same text" />

          <div className="mode-switch" role="group" aria-label="Conversation input mode">
            <button className={!isManual ? "mode-active" : ""} aria-pressed={!isManual} onClick={() => tab(false)}><PenLine size={14} /> Script</button>
            <button className={isManual ? "mode-active" : ""} aria-pressed={isManual} onClick={() => tab(true)}><MessageCircle size={14} /> Manual</button>
          </div>

          {isManual ? (
            <div className="manual-editor">
              {blocks.length ? (
                <ol className="bubbles">
                  {blocks.map((b, i) => (
                    <li key={i} className={`bubble-p${b.p}${lift ? (lift.from === i ? " held" : " sliding") : ""}`} onPointerDown={(e) => dragBubble(e, i)}
                      style={lift ? { transform: `translateY(${lift.from === i ? lift.dy : i > lift.from && i <= lift.to ? -lift.h : i < lift.from && i >= lift.to ? lift.h : 0}px)` } : undefined}>
                      <button type="button" className="bubble-who" title="Switch sender" onClick={() => editBlock(i, { p: b.p === 1 ? 2 : 1 })}>{side(b.p)}</button>
                      {/^\s*\[image:[\w-]+\]\s*$/.test(b.t)
                        ? <span className="bubble-photo"><ImageIcon size={15} />Photo</span>
                        : <textarea rows={1} value={b.t} aria-label={`Message ${i + 1}`} onChange={(e) => editBlock(i, { t: e.target.value.replace(/\n/g, " ") })} />}
                      <button type="button" className="bubble-del" aria-label={`Remove message ${i + 1}`} onClick={() => removeBlock(i)}><Trash2 size={14} /></button>
                    </li>
                  ))}
                </ol>
              ) : <div className="empty-queue">Write your first message below.</div>}
              <div className="sender-switch" role="group" aria-label="Choose message sender">
                <button type="button" className={who === 1 ? "sender-active sender-p1" : ""} aria-pressed={who === 1} onClick={() => setWho(1)}>Other <span>Left</span></button>
                <button type="button" className={who === 2 ? "sender-active sender-p2" : ""} aria-pressed={who === 2} onClick={() => setWho(2)}>You <span>Right</span></button>
              </div>
              <div className="composer">
                <button type="button" aria-label="Add image" onClick={() => manualImageInput.current?.click()}><ImagePlus size={17} /></button>
                <input value={draft} placeholder="Write a message" aria-label="New message" onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && draft.trim()) { addBlock(draft.trim()); setDraft(""); } }} />
                <button type="button" className="send" aria-label="Send" disabled={!draft.trim()} onClick={() => { addBlock(draft.trim()); setDraft(""); }}><Send size={16} /></button>
                <input ref={manualImageInput} type="file" accept="image/*" hidden onChange={(e) => { void addManualImage(e.target.files?.[0]); e.currentTarget.value = ""; }} />
              </div>
            </div>
          ) : (
            <div className="script-editor">
              <div className="field-topline">
                <label htmlFor="story-script">SCRIPT</label>
                <span className="tiny-counter">Other = left&nbsp;&nbsp; You = right</span>
              </div>
              <textarea ref={scriptInput} id="story-script" className="script-textarea" value={script} aria-label="Conversation script" onChange={(e) => setScript(e.target.value)} />
              <div className="script-format-note"><span className="format-chip">Other:</span><span className="format-chip">You:</span><span>Start each line with a speaker.</span></div>
              <div className="image-insert-row">
                <button type="button" className="secondary-button" onClick={() => openScriptImagePicker(1)}>▧ Image from Other</button>
                <button type="button" className="secondary-button" onClick={() => openScriptImagePicker(2)}>▧ Image from You</button>
                <input ref={p1ImageInput} type="file" accept="image/*" hidden
                  onChange={(e) => { void addScriptImage(e.target.files?.[0], 1); e.currentTarget.value = ""; }} />
                <input ref={p2ImageInput} type="file" accept="image/*" hidden
                  onChange={(e) => { void addScriptImage(e.target.files?.[0], 2); e.currentTarget.value = ""; }} />
              </div>
              <p className="helper-text script-helper">Images are inserted at your cursor position. Use the preview to check the flow.</p>
            </div>
          )}
          
          
          
        </aside>
        </div>
        

        <section className="preview-panel">
          <div className="preview-heading">
            <div>
              <span className="section-kicker">02 / PREVIEW</span>
              <h2>Live canvas</h2>
            </div>
            <div className="preview-live"><span className="status-dot" /> LIVE</div>
          </div>
          <div className={`preview-stage ${view.z > 1 ? "zoomed" : ""}`} ref={stage}
            onPointerDown={(e) => { if (view.z <= 1 || e.button > 1 || (e.target as HTMLElement).closest(".font-pop, textarea")) return;
              e.preventDefault();
              let px = 0, py = 0; const mx = e.currentTarget.clientWidth * (view.z - 1) / 2 + 60, my = e.currentTarget.clientHeight * (view.z - 1) / 2 + 60;
              follow((dx, dy) => { const sx = dx - px, sy = dy - py; px = dx; py = dy; setView((v) => ({ ...v, x: clamp(v.x + sx, -mx, mx), y: clamp(v.y + sy, -my, my) })); }, e); }}>
            <div className="zoomer" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
            <div className="preview-frame" ref={previewFrame} onContextMenu={openMenu}>
              <canvas ref={canvas} className={bg === "clear" ? "checker" : ""} width={1080} height={1920} aria-label="Animated preview" />
              <FontLayer hits={hits} zones={zones} onFont={setFont} onPause={pause} valueOf={valueOf} onText={onText} onAvatar={(f) => void chooseAvatar(f)} onReorder={reorder} onDrag={onDrag} onSelect={onSelect} onIcon={(id, x, y) => setIconPop({ id, x, y })} />
              {!noBreaks && <div className="reset-guide" style={{ top: `${(resetLine / 822) * 100}%` }} role="slider" tabIndex={0}
                aria-label="Conversation page reset line" aria-valuemin={300} aria-valuemax={790} aria-valuenow={resetLine}
                aria-valuetext={`New chat page starts at ${Math.round(resetLine / 822 * 100)} percent height`}
                onPointerDown={dragResetLine}
                onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setResetLine((v) => clamp(v + (e.key === "ArrowUp" ? -8 : 8), 300, 790)); } }}>
                <span>Drag to set where a new page starts</span>
              </div>}
            </div>
            </div>
            <div className="zoom-bar" onPointerDown={(e) => e.stopPropagation()}>
              <button onClick={() => zoomBy(1 / 1.3)} aria-label="Zoom out">−</button>
              <button onClick={() => setView({ z: 1, x: 0, y: 0 })} title="Reset zoom">{Math.round(view.z * 100)}%</button>
              <button onClick={() => zoomBy(1.3)} aria-label="Zoom in">+</button>
            </div>
          </div>
          <div className="preview-caption"><span className="caption-key">↕</span><span>Drag the dashed guide to choose where the next chat page begins.</span></div>
          <audio ref={audioPlayer} src={audioUrl || undefined} preload="auto" hidden />

          {!tlOpen && <Player clock={clock} end={endRef} playing={playing} onToggle={toggle} onSeek={seek} />}
        </section>
      <div className={`dock ${tlOpen ? "open" : ""}`}>{error && <div className="error-banner" role="alert">{error}</div>}
          <button type="button" className="tl-tab" aria-expanded={tlOpen} onClick={() => { setTlOpen(!tlOpen); setPicked([]); }}><ChevronUp size={16} />{tlOpen ? "Hide timeline" : "Show timeline"}</button>
          <div className="drawer" inert={!tlOpen}><div>
          {timelineMounted && <Timeline rows={rows} sounds={allSounds} clock={clock} playing={playing} busy={voiceBusy} vTracks={vTracks} aTracks={aTracks} picks={picked} setPicks={setPicked} razor={razor} setRazor={setRazor}
            onSeek={seek} onToggle={toggle} onMove={(c) => moveClips(c.filter((v) => v.pick.kind !== "sound" || v.pick.id >= 0))} onSound={setSound} onCut={cutAt} onSplit={split} onDelete={remove} onUndo={undo} onRedo={redo} onSpeed={setClipSpeed} shortcuts={shortcuts} setShortcuts={setShortcuts} onAddMessage={addAt} onTyping={setClipTyping} onPitch={setPitch} onCopy={(changes) => addCopies(changes.filter((v) => v.pick.kind !== "sound" || v.pick.id >= 0).map(copyOf))}
            onAddTrack={(k) => setExtra({ ...extra, [k]: (k === "v" ? vTracks : aTracks) + 1 })} onAddSound={addSound} onVoices={makeVoices} onTrim={trimSilence} trimming={trimming} canTrim={sfx.length > 0}
            onReset={wipeText}
            gui={(zoom, total, cutting) => <GuiTrack cuts={cuts} setCuts={setCuts} look={look} zoom={zoom} total={total} razor={cutting} clock={clock} remember={remember} />} />}</div></div></div>
      </main>

      {menu && <PreviewMenu target={menu} close={() => setMenu(null)} icons={icons} setIcons={setIcons} loadFont={loadFont} onStyle={(s) => { if ("msg" in menu) setStyle(menu.msg, s); }}
                text={"msg" in menu ? timelineMessages[menu.msg]?.t.replace(/\[image:[\w-]+\]/, "") ?? "" : ""} fonts={"msg" in menu ? fonts[menu.msg] : undefined}
                bubble={"msg" in menu && timelineMessages[menu.msg]?.p === 2 ? colors.p2 : colors.p1}><TopBarSettings bar={bar} setBar={setBar} header={header} setHeader={setHeader} icons={icons} setIcons={setIcons} /></PreviewMenu>}
      {iconPop && <IconPop {...iconPop} close={() => setIconPop(null)} bar={bar} setBar={setBar} icons={icons} setIcons={setIcons} badge={notificationText} setBadge={setNotificationText} />}
      <button type="button" className={`restore-top ${restart ? "armed" : ""}`} onClick={() => { if (!restart) { setRestart(true); setTimeout(() => setRestart(false), 4000); return; } setReady(false); setTimeout(() => void put("project", undefined).then(() => location.reload()), 50); }}><RotateCcw size={15} />{restart ? "Click again to erase all" : "Restore defaults"}</button>
      <button type="button" className="export-top" onClick={() => setExportOpen(true)}><Download size={16} />Export</button>
      {exportOpen && (
        <div className="crop-backdrop export-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setExportOpen(false); }}>
          <section className="crop-dialog export-dialog export-settings-content" role="dialog" aria-modal="true" aria-label="Export">
            <div className="crop-dialog-head">
              <div><h2>Export your video</h2><p>1080 × 1920</p></div>
              <button type="button" className="icon-button" aria-label="Close" autoFocus onClick={() => setExportOpen(false)}>×</button>
            </div>
            <div className="export-tiles">
              {([["video", async (...a: Parameters<typeof SaveJob>) => (await import("@/lib/export")).saveVideo(...a), Film, "Video", "With sound, ready to post", "MP4 / WebM"], ["PNG frames", async (...a: Parameters<typeof SaveJob>) => (await import("@/lib/export")).saveFrames(...a), FileArchive, "Frame sequence", "Every frame, for editing", "ZIP"], ["picture", async (...a: Parameters<typeof SaveJob>) => (await import("@/lib/export")).saveStill(...a), ImageIcon, "Still image", "The finished chat", "PNG"]] as const).map(([label, job, Icon, title, about, format]) => (
                <button key={label} type="button" disabled={!!busy || voiceBusy} onClick={() => download(label, job)}>
                  <Icon className="tile-icon" size={24} strokeWidth={1.6} /><strong>{title}</strong><span>{about}</span><em>{format}</em><Download className="tile-go" size={16} />
                </button>
              ))}
            </div>
            <p className="export-status" role="status">{busy || (bg === "clear"
              ? "Transparent video exports as WebM. PNG frames are available for editing workflows."
              : voiceEnabled
                ? "AI voices and your optional soundtrack are included in video exports. PNG exports are silent."
                : "Your optional soundtrack is included in video exports. PNG exports are silent.")}</p>
          </section>
        </div>
      )}

      {avatarCropOpen && avatarSource && avatarPreviewUrl && (
        <div className="crop-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setAvatarCropOpen(false); }}>
          <section className="crop-dialog" role="dialog" aria-modal="true" aria-labelledby="crop-title">
            <div className="crop-dialog-head">
              <div><span className="section-kicker">CONTACT IMAGE</span><h2 id="crop-title">Adjust your avatar</h2><p><small>Drag the photo to frame it inside the circle.</small></p></div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setAvatarCropOpen(false)}>×</button>
            </div>
            <div ref={avatarCropStage} className="avatar-crop-stage"
              onPointerDown={startAvatarDrag} onPointerMove={moveAvatarDrag} onPointerUp={finishAvatarDrag} onPointerCancel={finishAvatarDrag}>
              <img src={avatarPreviewUrl} alt="Contact photo crop preview" draggable={false}
                style={{ transform: `translate(${avatarOffset.x}px, ${avatarOffset.y}px) scale(${avatarZoom})` }} />
            </div>
            <div className="crop-zoom-row"><span aria-hidden="true">−</span><input type="range" min="1" max="3" step="0.05" value={avatarZoom} aria-label="Photo zoom"
              onChange={(e) => { const next = Number(e.target.value); const maxShift = (next - 1) * 88; setAvatarZoom(next); setAvatarOffset((old) => ({ x: clamp(old.x, -maxShift, maxShift), y: clamp(old.y, -maxShift, maxShift) })); }} /><span aria-hidden="true">＋</span></div>
            <div className="crop-dialog-actions"><button type="button" className="subtle-reset" onClick={() => { setAvatarZoom(1); setAvatarOffset({ x: 0, y: 0 }); }}>Reset crop</button><div><button type="button" className="secondary-button" onClick={() => setAvatarCropOpen(false)}>Cancel</button><button type="button" className="play-button" onClick={() => { void applyAvatarCrop(); }}>Apply crop</button></div></div>
          </section>
        </div>
      )}
    </div>
  );
}
