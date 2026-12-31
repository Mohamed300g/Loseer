import Link from "next/link";
import "./explore.css";

// plain server component: the whole page is HTML and CSS, with no page script of its own
const CHAT = [["o", "you still up?"], ["y", "yeah why"], ["o", "check the group chat"], ["y", "WHAT is that 💀"], ["o", "told you"]];
const STEPS = [
  ["Write the chat", "One line per message. “You” sits on the right, “Other” on the left."],
  ["Style and time it", "Pick the app look, voices and background, then nudge anything on the timeline."],
  ["Export the Short", "Get a vertical 1080×1920 video, made on your own computer."],
];
const FEATURES = [
  ["A real timeline", "Cut, stretch, duplicate and undo your messages and sounds like in a video editor.", "wide"],
  ["Four chat looks", "iMessage, WhatsApp, Instagram and Snapchat, each with its own typing dots.", ""],
  ["Voices that read it", "A free AI voice for each side, or connect your ElevenLabs key.", ""],
  ["Your footage behind it", "Upload gameplay or any video and it fills the frame behind the chat.", ""],
  ["Style single letters", "Mark any words and change their color, highlight or font.", "wide"],
];
const FAQ = [
  ["Do I need an account?", "No. Open the studio and start typing."],
  ["Can I use my own gameplay?", "Yes. Choose Video under the background options and upload it."],
  ["Do the voices cost anything?", "The built-in voices are free. ElevenLabs uses your own key and plan."],
  ["Which browser should I use?", "A recent Chrome or Edge works best for video export."],
];
const CLIPS = [[2, 17], [21, 14], [37, 24], [63, 13], [78, 20]];

const Logo = () => <span className="ex-logo"><img src="/logo-icon.png" alt="" width={50} height={38} /><img src="/logo-word.png" alt="niteveil.net" width={133} height={22} /></span>;
const Open = ({ children = "Open the studio" }: { children?: string }) => <Link className="ex-btn" href="/home">{children}</Link>;

export default function Explore() {
  return (
    <div className="ex">
      <nav className="ex-wrap ex-nav"><Logo /><a href="#how">How it works</a><a href="#features">Features</a><a href="#faq">Questions</a><Open /></nav>
      <main>
        <section className="ex-wrap ex-hero">
          <div>
            <h1>Type a chat.<br />Post a Short.</h1>
            <p>niteveil.net turns a written conversation into a vertical video with chat bubbles, voices and gameplay behind it.</p>
            <div className="ex-actions"><Open>Make a video</Open><a className="ex-btn ex-ghost" href="#how">See how it works</a></div>
          </div>
          <div className="ex-phone" aria-label="Example text conversation video">
            <div className="ex-card">
              <header><i />Jay</header>
              {CHAT.map(([who, text], i) => <p key={text} className={who} style={{ animationDelay: `${0.4 + i * 1.1}s` }}>{text}</p>)}
            </div>
          </div>
        </section>
        <div className="ex-wrap ex-timeline" aria-hidden="true">
          <div className="ex-ruler">{["00:00", "00:02", "00:04", "00:06", "00:08", "00:10"].map((t) => <span key={t}>{t}</span>)}</div>
          <div className="ex-track">{CLIPS.map(([at, w], i) => <b key={at} style={{ left: `${at}%`, width: `${w}%` }}>{CHAT[i][1]}</b>)}</div>
          <div className="ex-track ex-audio">{Array.from({ length: 110 }, (_, i) => <i key={i} style={{ height: `${Math.round(12 + 70 * Math.abs(Math.sin(i * 0.7) * Math.sin(i * 0.19)))}%` }} />)}</div>
          <div className="ex-head" />
        </div>
        <section id="how" className="ex-wrap">
          <h2>From script to video in three steps</h2>
          <ol className="ex-steps">{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
        </section>
        <section id="features" className="ex-wrap">
          <h2>Edit every detail, or none of it</h2>
          <div className="ex-grid">{FEATURES.map(([t, d, size]) => <article key={t} className={size}><h3>{t}</h3><p>{d}</p></article>)}</div>
        </section>
        <section id="faq" className="ex-wrap ex-faq">
          <h2>Questions</h2>
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>
        <section className="ex-wrap ex-end"><h2>Your next story starts with one text.</h2><Open>Make a video</Open></section>
      </main>
      <footer className="ex-wrap"><Logo /><span>© 2026 niteveil.net</span></footer>
    </div>
  );
}
