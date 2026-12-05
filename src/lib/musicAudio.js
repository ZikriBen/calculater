// Tiny WebAudio synthesizer for the music game (no samples, no network).
import { midiOf } from "./musicEngine.js";

let ctx = null;
export const audioContext = () => {
  if (!ctx) {
    const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
};

const freq = (p) => 440 * Math.pow(2, (midiOf(p) - 69) / 12);

// Schedule events ({ t0, p, d } in eighths). Returns { start, stop } where start
// is the AudioContext time of t = 0.
export const playEvents = (events, eighthSec) => {
  const ac = audioContext();
  if (!ac) return null;
  const start = ac.currentTime + 0.08;
  const master = ac.createGain(); master.gain.value = 0.22; master.connect(ac.destination);
  for (const e of events) {
    const t = start + e.t0 * eighthSec, dur = Math.max(0.08, e.d * eighthSec * 0.92);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.18);
    g.gain.setValueAtTime(0.35, t + Math.max(0.19, dur - 0.06));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master);
    for (const [type, mul, vol] of [["triangle", 1, 1], ["sine", 2, 0.25]]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = /** @type {OscillatorType} */ (type); o.frequency.value = freq(e.p) * Number(mul); og.gain.value = Number(vol);
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  return { start, stop: () => { try { master.disconnect(); } catch { /* already gone */ } } };
};
