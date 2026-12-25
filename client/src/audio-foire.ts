// Sons de la foire des Tuileries : orgue de manège (air original), vent et rails du train, cliquet de la chaîne, cris, monstres, gerbe
// d'eau, tampons. Tout est synthétisé ; rien ne joue tant que le son n'est pas débloqué (audio.ts).
import { coupures, sonCommun as sons } from './audio';

let vent: { g: GainNode; f: BiquadFilterNode; r: GainNode; rf: BiquadFilterNode } | null = null, orgue: GainNode | null = null, prochaine = 0, rang = 0;
// coupé avec le reste du jeu ; inscrit au premier son
let inscrit = false; const couper = (): void => { if (vent) vent.g.gain.value = vent.r.gain.value = 0; if (orgue) orgue.gain.value = 0; };
function sonCommun(): ReturnType<typeof sons> { if (!inscrit) { inscrit = true; coupures.push(couper); } return sons(); }

function souffle(duree: number, type: BiquadFilterType, f0: number, f1: number, vol: number, retard = 0): void {
  const c = sonCommun(); if (!c || vol < 0.01) return; const { ctx, bruit } = c, t = ctx.currentTime + retard, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = bruit; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + duree); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + duree * 0.06); g.gain.exponentialRampToValueAtTime(0.0008, t + duree);
  s.connect(f).connect(g).connect(ctx.destination); s.start(t, Math.random()); s.stop(t + duree);
}
function voix(type: OscillatorType, pts: [number, number][], vol: number, filtre: number, retard = 0): void {
  const c = sonCommun(); if (!c || vol < 0.01) return; const { ctx } = c, t = ctx.currentTime + retard, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), d = pts[pts.length - 1][0];
  o.type = type; f.type = 'bandpass'; f.frequency.value = filtre; f.Q.value = 1.2; o.frequency.setValueAtTime(pts[0][1], t); for (const [u, h] of pts) o.frequency.linearRampToValueAtTime(h, t + u);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  o.connect(f).connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
}
/** Vent aux oreilles et grondement des rails : v en m/s, `rail` 0 en vol (le silence dit qu'on a quitté le rail). */
export function ventTrain(v: number, rail: number): void {
  const c = sonCommun(); if (!c) return; const { ctx, bruit } = c;
  if (!vent) { if (v <= 0) return; const fil = (type: BiquadFilterType) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruit; s.loop = true; f.type = type; g.gain.value = 0; s.connect(f).connect(g).connect(ctx.destination); s.start(); return { f, g }; }; const a = fil('bandpass'), b = fil('lowpass'); vent = { g: a.g, f: a.f, r: b.g, rf: b.f }; }
  const t = ctx.currentTime, k = Math.min(1, v / 27); vent.g.gain.setTargetAtTime(0.5 * k * k * (rail ? 1 : 1.25), t, 0.08); vent.f.frequency.setTargetAtTime(300 + 1100 * k, t, 0.1); vent.r.gain.setTargetAtTime(rail * 0.55 * k, t, 0.03); vent.rf.frequency.setTargetAtTime(110 + 190 * k, t, 0.1);
}
export function cliquet(vol = 1): void { souffle(0.05, 'bandpass', 2100, 900, 0.5 * vol); voix('square', [[0, 190], [0.05, 120]], 0.12 * vol, 700); }
/** Cris des passagers dans une chute. */
export function cris(vol = 1): void { for (let i = 0; i < 4; i++) { const h = 560 + 210 * i + 60 * Math.random(); voix('sawtooth', [[0, h * 0.8], [0.25, h * 1.35], [0.6, h * 1.25], [0.75, h * 1.33], [1.7, h * 0.7]], 0.05 * vol, 1500 + 250 * i, i * 0.09); } }
/** Rugissement d'un monstre, `n` son rang. */
export function rugir(n: number, vol = 1): void {
  const b = [150, 420, 260, 95, 70][n % 5]; voix('sawtooth', [[0, b], [0.12, b * 2.3], [0.5, b * 1.5], [1.1, b * 0.6]], 0.42 * vol, 620 + 190 * n); voix('square', [[0, b * 1.03], [0.15, b * 2.1], [1, b * 0.55]], 0.2 * vol, 420); souffle(0.9, 'bandpass', 2600, 300, 0.4 * vol);
}
export function gerbe(vol = 1): void { souffle(1.9, 'lowpass', 5200, 380, 0.95 * vol); souffle(0.5, 'lowpass', 500, 90, 1.1 * vol); }
export function catapulte(vol = 1): void { voix('sawtooth', [[0, 70], [0.9, 640]], 0.3 * vol, 520); souffle(1, 'bandpass', 300, 3200, 0.6 * vol); }
export function tampon(vol = 1): void { souffle(0.16, 'lowpass', 620, 120, 1.1 * vol); voix('triangle', [[0, 150], [0.14, 60]], 0.5 * vol, 180); }

// Petite valse d'orgue, composée pour le jeu : [demi-tons depuis do4, durée en temps]
const AIR: [number, number][] = [[7, 1], [12, 1], [16, 1], [14, 2], [11, 1], [12, 1], [9, 1], [5, 1], [7, 3], [4, 1], [7, 1], [12, 1], [11, 2], [9, 1], [7, 1], [6, 1], [9, 1], [7, 3], [7, 1], [12, 1], [16, 1], [17, 2], [14, 1], [16, 1], [12, 1], [9, 1], [14, 3], [12, 1], [11, 1], [9, 1], [7, 1], [9, 1], [11, 1], [12, 3], [12, 3]];
const BASSE = [0, 7, 5, 0, 0, 7, 2, 7, 0, 5, 9, 2, 7, 7, 0, 0];
let mesure = 0;
/** À chaque image : l'orgue s'entend à `vol` (0 : loin de la foire, rien n'est programmé). */
export function orgueForain(vol: number): void {
  const c = sonCommun(); if (!c) return; const { ctx } = c, t = ctx.currentTime;
  if (vol <= 0.005) { if (orgue) orgue.gain.setTargetAtTime(0, t, 0.3); prochaine = 0; return; }
  if (!orgue) { orgue = ctx.createGain(); orgue.gain.value = 0; orgue.connect(ctx.destination); }
  orgue.gain.setTargetAtTime(vol * 0.16, t, 0.25); if (prochaine < t) prochaine = t + 0.05;
  const T = 0.33, note = (demi: number, a: number, d: number, v: number, type: OscillatorType) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = 261.63 * 2 ** (demi / 12); g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v, a + 0.02); g.gain.setValueAtTime(v, a + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, a + d); o.connect(g).connect(orgue!); o.start(a); o.stop(a + d); };
  while (prochaine < t + 0.25) {
    const [h, n] = AIR[rang % AIR.length]; note(h + 12, prochaine, n * T * 0.94, 0.4, 'square'); note(h + 24, prochaine, n * T * 0.9, 0.14, 'triangle');
    for (let k = 0; k < n; k++) { const m = Math.floor(mesure / 3) % BASSE.length, b = BASSE[m], q = mesure % 3; if (q === 0) note(b - 12, prochaine + k * T, T * 0.7, 0.55, 'triangle'); else for (const i of [4, 7]) note(b + i, prochaine + k * T, T * 0.35, 0.16, 'square'); mesure++; }
    prochaine += n * T; if (++rang % AIR.length === 0) mesure = 0;
  }
}
