# TextReels

A browser-based fake text conversation video maker.

## Studio interface

The workspace uses a left-side settings dock with separate icon categories for Profile, Appearance, Motion, AI Voices, Soundtrack, and Export. The conversation editor sits beside the live phone preview. A two-lane P1/P2 message timeline is built directly under the script or manual composer; selecting a clip starts preview from that message. The midnight-purple palette is inspired by the supplied pixel-night reference.

## AI voiceover

TextReels can automatically speak each text message as its bubble appears. P1 and P2 can use different voices, and you can test them before playing. Image-only messages are not spoken. The speech is timed with the conversation and can be included in MP4/WebM video exports with the optional soundtrack. The playback-speed slider changes both the animation and voice playback.

The free voice engine is Kokoro TTS running on the Node server (`app/api/tts`). The first line downloads the model (about 330 MB) to the server; set `TTS_DTYPE=q8` for a smaller, faster model. ElevenLabs requests also go through the server. This needs a long-running Node server, not a static host.

The voices in the selector are English (American and British). Other languages are not currently supported by this voice setup.

## Run

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

## Export notes

- MP4/WebM video exports can include AI message voices and the optional soundtrack.
- Animated PNG, PNG frame ZIP, and still PNG exports are image formats and do not contain audio.
- The voice model loads only when AI voiceover is first used, not when TextReels opens.
