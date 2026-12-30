/** Small synthesized sounds, so there are no files to load. Browsers allow sound only after a click or key press. */
let audio: AudioContext | null = null;
export let muted = false;
export const setMuted = (m: boolean) => { muted = m; };

export function unlockSound() {
  audio ??= new AudioContext();
  void audio.resume();
}
export const soundReady = () => audio?.state === 'running';

function note(freq: number, at: number, length: number, type: OscillatorType = 'triangle', loud = 0.18, slide = 1) {
  if (!audio || muted || audio.state !== 'running') return;
  const t = audio.currentTime + at;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * slide, t + length);
  g.gain.setValueAtTime(loud, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + length);
}

export const play = {
  sit: () => note(180, 0, 0.22, 'sine', 0.4, 1.9),
  tap: () => note(520, 0, 0.07, 'triangle', 0.12),
  tick: () => note(900, 0, 0.05, 'square', 0.05),
  next: () => { note(392, 0, 0.14); note(587, 0.1, 0.22); },
  flash: () => { note(1200, 0, 0.12, 'square', 0.12, 0.5); },
  reveal: () => { note(262, 0, 0.16); note(330, 0.12, 0.16); note(523, 0.24, 0.4); },
  win: () => { [392, 523, 659, 784].forEach((f, i) => note(f, i * 0.13, 0.35)); },
};
