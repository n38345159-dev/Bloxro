// All sounds are made with math - no audio files needed.
import { settings, change } from './settings.js';
let ctx;
export const SOUNDS = ['coin', 'jump', 'boing', 'ouch', 'ding', 'win', 'pop', 'boom', 'laser', 'sad'];
const vol = { valueOf: () => settings.vol }; // always the newest setting
export const volume = v => { if (v !== undefined) change('vol', v); return settings.vol; };
function tone(f0, f1, at, len, type = 'square', g = 0.16) {
  const o = ctx.createOscillator(), a = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  a.gain.setValueAtTime(g * vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + len);
}
function noise(len, g) {
  const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource(), a = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; a.gain.value = g * vol; s.buffer = b; s.connect(f).connect(a).connect(ctx.destination); s.start();
}
export function play(name) {
  if (!settings.vol) return;
  try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch { return; }
  ({
    coin: () => { tone(988, 988, 0, 0.08); tone(1319, 1319, 0.08, 0.3); }, jump: () => tone(260, 560, 0, 0.14, 'triangle', 0.14), boing: () => { tone(140, 620, 0, 0.18, 'sine', 0.4); tone(620, 240, 0.18, 0.2, 'sine', 0.3); },
    ouch: () => tone(420, 90, 0, 0.3, 'sawtooth'), ding: () => { tone(1175, 1175, 0, 0.5, 'sine', 0.3); tone(1760, 1760, 0.06, 0.6, 'sine', 0.2); }, win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i * 0.11, 0.24)),
    pop: () => tone(300, 900, 0, 0.07, 'sine', 0.4), boom: () => { noise(0.8, 1); tone(120, 30, 0, 0.6, 'sine', 0.5); }, laser: () => tone(1600, 160, 0, 0.22, 'sawtooth', 0.12), sad: () => [392, 370, 349, 330].forEach((f, i) => tone(f, i === 3 ? f * 0.9 : f, i * 0.28, i === 3 ? 0.8 : 0.26, 'triangle', 0.25)),
  }[name] || (() => {}))();
}
