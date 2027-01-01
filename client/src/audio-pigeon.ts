// T1315 : les sons du jeu du pigeon, synthétisés sur le contexte commun (audio.ts) : le roucoulement, l'effort, la fiente qui s'écrase.
// Rien n'est créé tant que le jeu n'est pas ouvert.
import { sonCommun } from './audio';

/** Une note soufflée, de f0 à f1, tremblée à `trem` Hz. */
function voix(f0: number, f1: number, d: number, vol: number, retard = 0, trem = 0, type: OscillatorType = 'triangle'): void {
  const c = sonCommun(); if (!c) return; const { ctx } = c, t = ctx.currentTime + retard, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + d * 0.25); g.gain.linearRampToValueAtTime(vol * 0.8, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d);
  if (trem) { const l = ctx.createOscillator(), a = ctx.createGain(); l.frequency.value = trem; a.gain.value = vol * 0.45; l.connect(a).connect(g.gain); l.start(t); l.stop(t + d); }
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
}
/** Un souffle de bruit filtré, de f0 à f1. */
function souffle(d: number, type: BiquadFilterType, f0: number, f1: number, vol: number, retard = 0): void {
  const c = sonCommun(); if (!c) return; const { ctx, bruit } = c, t = ctx.currentTime + retard, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = bruit; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f).connect(g).connect(ctx.destination); s.start(t, Math.random()); s.stop(t + d + 0.02);
}
/** « Rou, rou-couuu » ; `h` : hauteur de la voix. */
export function roucoule(vol = 1, h = 1): void { voix(265 * h, 310 * h, 0.2, 0.13 * vol, 0, 24); voix(320 * h, 390 * h, 0.18, 0.15 * vol, 0.24, 26); voix(400 * h, 255 * h, 0.55, 0.17 * vol, 0.44, 21); }
/** L'effort, pendant l'accroupi : un petit grincement qui monte. */
export function pousse(): void { voix(330, 620, 0.42, 0.05, 0, 31, 'sawtooth'); voix(200, 300, 0.4, 0.1, 0.02, 17); }
/** Le lâcher : un « prout » minuscule. */
export function lache(): void { voix(240, 115, 0.13, 0.14, 0, 46, 'sawtooth'); }
/** L'écrasement ; `k` : 1 sur une tête, moins au sol ou sur une toile. */
export function ecrase(k = 1): void {
  souffle(0.09, 'lowpass', 1700, 420, 0.75 * k); souffle(0.13, 'bandpass', 900, 300, 0.5 * k, 0.03);
  if (k > 0.8) { voix(520, 180, 0.1, 0.16); voix(740, 1180, 0.1, 0.07, 0.09, 0, 'square'); }
}
/** Le passant qui râle : deux syllabes étouffées, plus graves ou plus aiguës selon lui. */
export function rale(h: number): void { voix(190 * h, 250 * h, 0.14, 0.08, 0.1, 0, 'sawtooth'); voix(260 * h, 150 * h, 0.24, 0.09, 0.27, 0, 'sawtooth'); }
/** La fin de la partie : trois battements d'ailes et un roucoulement. */
export function fin(): void { for (let i = 0; i < 3; i++) souffle(0.08, 'bandpass', 700, 380, 0.4, i * 0.09); setTimeout(roucoule, 320, 0.9); }
