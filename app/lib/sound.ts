/** Web Audio synthesis only: no audio files, nothing to license. Off until the user opts in. */
let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  ctx ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return ctx;
}
function note(freq: number, at: number, dur: number, type: OscillatorType = "sine", gain = 0.12) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + at);
  g.gain.setValueAtTime(0.0001, c.currentTime + at); g.gain.exponentialRampToValueAtTime(gain, c.currentTime + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  o.connect(g).connect(c.destination); o.start(c.currentTime + at); o.stop(c.currentTime + at + dur + 0.05);
}
export function chime(tier: 1 | 2 | 3) {
  if (tier === 1) { note(784, 0, 0.25); note(988, 0.14, 0.3); }
  if (tier === 2) { note(523, 0, 0.2); note(659, 0.12, 0.2); note(880, 0.24, 0.35, "triangle", 0.14); }
  if (tier === 3) { for (let i = 0; i < 6; i++) note(i % 2 ? 880 : 660, i * 0.22, 0.22, "sawtooth", 0.1); }
}
export const sting = () => { note(220, 0, 0.08, "square", 0.08); note(440, 0.06, 0.12, "square", 0.08); };
export function voice(text: string) {
  if (typeof speechSynthesis === "undefined") return;
  const u = new SpeechSynthesisUtterance(text); u.rate = 1.1; u.pitch = 1.1; speechSynthesis.cancel(); speechSynthesis.speak(u);
}
