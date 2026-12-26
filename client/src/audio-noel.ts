// Sons de la patinoire de Noël : boîte à musique (airs traditionnels du domaine public), couinement d'un pingouin, neige qui éclate. Tout est
// synthétisé ; rien ne joue tant que le son n'est pas débloqué (audio.ts).
import { coupures, sonCommun as sons } from './audio';

let boite: GainNode | null = null, prochaine = 0, rang = 0, battue = 0, air = 0, C: ReturnType<typeof sons> = null;
function commun(): ReturnType<typeof sons> { if (!C && (C = sons())) coupures.push(() => { if (boite) boite.gain.value = 0; }); return C; }

// [demi-tons depuis do4, durée en temps] ; basse : une par mesure
type Air = { t: number; mesure: number; notes: [number, number][]; basse: number[] };
/** « Vive le vent » (Pierpont, 1857), « Douce nuit » (Gruber, 1818), « Mon beau sapin » (air populaire allemand). */
export const AIRS: Air[] = [
  { t: 0.27, mesure: 4, notes: [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1.5], [4, 0.5], [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2], [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1.5], [4, 0.5], [7, 1], [7, 1], [5, 1], [2, 1], [0, 4]], basse: [0, 0, 0, 0, 5, 0, 2, 7, 0, 0, 0, 0, 5, 0, 7, 0] },
  { t: 0.42, mesure: 3, notes: [[7, 1.5], [9, 0.5], [7, 1], [4, 3], [7, 1.5], [9, 0.5], [7, 1], [4, 3], [14, 2], [14, 1], [11, 3], [12, 2], [12, 1], [7, 3], [9, 2], [9, 1], [12, 1.5], [11, 0.5], [9, 1], [7, 1.5], [9, 0.5], [7, 1], [4, 3], [14, 2], [14, 1], [17, 1.5], [14, 0.5], [11, 1], [12, 3], [16, 3], [12, 1.5], [7, 0.5], [4, 1], [7, 1.5], [5, 0.5], [2, 1], [0, 3]], basse: [0, 0, 0, 0, 7, 7, 0, 0, 5, 5, 0, 0, 7, 7, 0, 0, 0, 7, 0] },
  { t: 0.4, mesure: 3, notes: [[0, 1], [5, 0.75], [5, 0.25], [5, 1.5], [7, 0.5], [9, 0.75], [9, 0.25], [9, 1.5], [9, 0.5], [7, 0.5], [9, 0.5], [10, 1], [4, 1], [7, 1], [5, 2]], basse: [5, 5, 0, 5] }];
/** Une lame qui tinte à l'instant a : la note et sa résonance. */
function tinte(demi: number, a: number, v: number, d: number): void { const ctx = C!.ctx; for (const [r, k, q] of [[1, 1, 1], [3.01, 0.22, 0.4]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 523.25 * 2 ** (demi / 12) * r; g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v * k, a + 0.004); g.gain.exponentialRampToValueAtTime(0.0002, a + d * q); o.connect(g).connect(boite!); o.start(a); o.stop(a + d * q); } }
/** Une note de l'air en cours, et la basse des mesures qui commencent pendant qu'elle dure : une mesure à la fois, à l'horloge de la mélodie, qu'un à-coup
 *  recale donc avec elle. */
function joue(): void {
  const A = AIRS[air], [h, n] = A.notes[rang], leve = air === 2 ? 1 : 0;   // « Mon beau sapin » part d'une levée
  A.basse.forEach((q, m) => { const o = m * A.mesure + leve - battue; if (o >= 0 && o < n) for (let k = 0; k < A.mesure; k++) tinte((k ? q + (k % 2 ? 4 : 7) : q) - 12, prochaine + (o + k) * A.t, k ? 0.13 : 0.3, 0.9); });
  tinte(h + 12, prochaine, 0.42, 1.5); prochaine += n * A.t; battue += n; if (++rang >= A.notes.length) { rang = battue = 0; air = (air + 1) % AIRS.length; prochaine += 2.4; }
}
/** À chaque image : la boîte à musique s'entend à `vol` (0 : rien n'est programmé). Un air après l'autre, un silence entre deux. */
export function boiteMusique(vol: number): void {
  const c = commun(); if (!c) return; const ctx = c.ctx, t = ctx.currentTime;
  if (vol <= 0.01) { boite?.gain.setTargetAtTime(0, t, 0.4); prochaine = 0; return; }
  if (!boite) { boite = ctx.createGain(); boite.gain.value = 0; boite.connect(ctx.destination); }
  boite.gain.setTargetAtTime(vol * 0.2, t, 0.4); if (prochaine < t) prochaine = t + 0.1;
  while (prochaine < t + 0.25) joue();
}
function glisse(type: OscillatorType, f0: number, f1: number, d: number, vol: number, retard = 0): void {
  const c = commun(); if (!c || vol < 0.01) return; const { ctx } = c, t = ctx.currentTime + retard, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
}
/** Un pingouin bousculé. */
export function couic(vol = 1): void { glisse('square', 620, 1250, 0.11, 0.09 * vol); glisse('square', 900, 480, 0.2, 0.08 * vol, 0.12); }
/** Le rire du Père Noël : trois « ho » graves. */
export function hohoho(vol = 1): void { for (let k = 0; k < 3; k++) { glisse('sawtooth', 165 - k * 12, 105 - k * 8, 0.24, 0.17 * vol, k * 0.3); glisse('triangle', 330 - k * 24, 205 - k * 16, 0.24, 0.2 * vol, k * 0.3); } }
