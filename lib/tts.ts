export type SpeechAudio = {
  samples: Float32Array;
  sampleRate: number;
  duration: number;
};

export type SpeechClip = SpeechAudio & {
  messageIndex: number;
};
