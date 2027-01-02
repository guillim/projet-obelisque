// Les sons des courses de lévriers, faits par le code : aboiements, galop dans le sable, clameur du public, ouverture des boîtes.
import { coupures, sonCommun } from './audio';

/** Un souffle de bruit filtré, de `d` secondes, à partir de `retard`. */
function souffle(d: number, type: BiquadFilterType, f0: number, f1: number, gain: number, retard = 0): void {
  const son = sonCommun(); if (!son) return; const { ctx, bruit } = son, t = ctx.currentTime + retard, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = bruit; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + d * 0.12); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  s.connect(f).connect(g).connect(ctx.destination); s.start(t, Math.random()); s.stop(t + d + 0.05);
}
/** Un aboiement : une voix rauque qui tombe ; `h` : plus aigu au-dessus de 1. */
export function aboiement(volume = 1, h = 1, retard = 0): void {
  const son = sonCommun(); if (!son || volume < 0.03) return; const { ctx } = son, t = ctx.currentTime + retard, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(300 * h, t); o.frequency.linearRampToValueAtTime(470 * h, t + 0.035); o.frequency.exponentialRampToValueAtTime(190 * h, t + 0.15); f.type = 'bandpass'; f.frequency.value = 950 * h; f.Q.value = 1.1;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3 * volume, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.17); o.connect(f).connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
  souffle(0.13, 'bandpass', 1500 * h, 700 * h, 0.22 * volume, retard);
}
/** Un appui de galop dans le sable. */
export function foulee(volume: number): void { if (volume > 0.03) souffle(0.09, 'lowpass', 420, 130, 0.4 * volume); }
export function ouverture(): void { souffle(0.12, 'highpass', 1800, 900, 0.5); souffle(0.25, 'lowpass', 500, 90, 0.9); }

let clameur: { s: AudioBufferSourceNode; g: GainNode } | null = null, inscrit = false;
/** La clameur du public, de 0 (silence) à 1 (la ligne droite). */
export function clameurPublic(k: number): void {
  const son = sonCommun(); if (!son) return; const { ctx, bruit } = son;
  if (!clameur) {
    if (k <= 0) return; if (!inscrit) { inscrit = true; coupures.push(() => { if (clameur) clameur.g.gain.value = 0; }); }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruit; s.loop = true; s.playbackRate.value = 0.7; f.type = 'bandpass'; f.frequency.value = 820; f.Q.value = 0.6; g.gain.value = 0; s.connect(f).connect(g).connect(ctx.destination); s.start(); clameur = { s, g };
  }
  clameur.g.gain.setTargetAtTime(0.3 * k * k, ctx.currentTime, 0.25);
}
/** Un coup de grosse caisse de la tribune ; `sec` : le claquement de mains qui répond. */
export function tambour(volume: number, sec = false, retard = 0): void {
  const son = sonCommun(); if (!son || volume < 0.03) return; if (sec) { souffle(0.09, 'bandpass', 1900, 1100, 0.3 * volume, retard); return; }
  const { ctx } = son, t = ctx.currentTime + retard, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * volume, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.3); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.32); souffle(0.05, 'lowpass', 700, 200, 0.25 * volume, retard);
}
/** La corne de brume du kop. */
export function corne(volume: number, h = 1): void {
  const son = sonCommun(); if (!son || volume < 0.03) return; const { ctx } = son, t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(g).connect(ctx.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * volume, t + 0.05); g.gain.setValueAtTime(0.09 * volume, t + 0.75); g.gain.exponentialRampToValueAtTime(0.0008, t + 1);
  for (const q of [233, 294]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(q * h * 0.94, t); o.frequency.linearRampToValueAtTime(q * h, t + 0.09); o.connect(f); o.start(t); o.stop(t + 1.02); }
}
