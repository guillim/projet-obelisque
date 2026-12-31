// T1282 : les sons de l'Arc (escalade, chute, parachute), faits par le code. Deux boucles de bruit réglées à chaque image (le vent, le battement
// de la toile) et des coups brefs tirés du même bruit ; rien ne joue tant que le son n'est pas débloqué (audio.ts). Aucune voix : que du souffle.
import { coeur, coupures, sonCommun, souffle, thud } from './audio';

interface Voie { s: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode }
let vent: Voie | null = null, toile: Voie | null = null, houle: OscillatorNode | null = null, inscrit = false, battu = -9;
const couper = (): void => { if (vent) vent.g.gain.value = 0; if (toile) toile.g.gain.value = 0; };

/** Volume du vent, de 0 à 0,5 : `v` vitesse dans l'air (m/s), `h` hauteur (m) ; un souffle à peine au pied du mur, net en haut, fort en chute. */
export const volumeVent = (v: number, h: number): number => Math.min(0.5, 0.07 * Math.min(1, Math.max(0, h) / 45) + 0.43 * Math.min(1, Math.max(0, v) / 16) ** 1.6);
/** Battements par seconde du cœur : 0 au-dessus de 14 m, puis de 1,7 à 3,2 quand le sol monte. */
export const rythmeCoeur = (h: number): number => h >= 14 || h <= 0 ? 0 : 3.2 - 1.5 * h / 14;

/** À chaque image tant que le jeu de l'Arc est ouvert. `v` : vitesse dans l'air (m/s ; 0 sur le mur), `h` : hauteur au-dessus du sol (m),
 *  `voile` : part de toile gonflée (0 à 1). */
export function sonArc(v: number, h: number, voile: number): void {
  const son = sonCommun(); if (!son) return; const { ctx, bruit } = son;
  if (!vent || !toile) {
    if (!inscrit) { inscrit = true; coupures.push(couper); }
    const voie = (type: BiquadFilterType, hz: number): Voie => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruit; s.loop = true; f.type = type; f.frequency.value = hz; g.gain.value = 0; s.connect(f).connect(g).connect(ctx.destination); s.start(); return { s, f, g }; };
    vent = voie('bandpass', 380); toile = voie('lowpass', 420);
    // le claquement régulier de la toile : le filtre s'ouvre et se ferme onze fois par seconde
    houle = ctx.createOscillator(); const p = ctx.createGain(); houle.frequency.value = 11; p.gain.value = 260; houle.connect(p).connect(toile.f.frequency); houle.start();
  }
  const t = ctx.currentTime, k = Math.min(1, Math.max(0, v) / 16);
  vent.g.gain.setTargetAtTime(volumeVent(v, h), t, 0.12); vent.f.frequency.setTargetAtTime(380 + 900 * k, t, 0.15); toile.g.gain.setTargetAtTime(0.2 * voile, t, 0.08);
}
/** Le cœur sous 14 m, en chute libre seulement : à appeler à chaque image, `t` en secondes réelles. */
export function coeurArc(h: number, t: number): void { const r = rythmeCoeur(h); if (r > 0 && (t - battu >= 1 / r || t < battu)) { battu = t; coeur(0.5 + 0.5 * (1 - h / 14)); } }

/** Un coup de bruit filtré : durée (s), filtre de f0 à f1 (Hz), volume, montée (s), retard (s). */
function coup(duree: number, type: BiquadFilterType, f0: number, f1: number, vol: number, montee = 0.004, retard = 0): void {
  const son = sonCommun(); if (!son || vol < 0.004) return; const { ctx, bruit } = son, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + retard;
  s.buffer = bruit; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + duree);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + montee); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  s.connect(f).connect(g).connect(ctx.destination); s.start(t, Math.random()); s.stop(t + duree + 0.02);
}
/** La main se pose : tape sourde sur la pierre, puis frottement de magnésie. `force` : 1 ordinaire, 1,6 à la réception d'un saut. */
export function mainPierre(force = 1): void { coup(0.07, 'lowpass', 900, 260, 0.34 * force); coup(0.13, 'highpass', 3000, 4600, 0.07 * force, 0.03, 0.02); }
/** L'effort du saut : une expiration brève, sans voix, et le tissu. */
export function elanArc(): void { coup(0.26, 'bandpass', 1500, 750, 0.3, 0.05); coup(0.2, 'lowpass', 700, 300, 0.16, 0.04, 0.05); }
/** Les mains glissent : long frottement qui descend. */
export function glisseArc(): void { coup(0.65, 'bandpass', 3400, 1300, 0.26, 0.05); coup(0.5, 'lowpass', 600, 240, 0.22, 0.08); souffle(0.5); }
/** Une prise friable : `avant` vrai, elle craque (avertissement) ; faux, elle cède et les éclats tombent. */
export function pierreFriable(avant: boolean): void {
  coup(0.05, 'bandpass', 2300, 1500, 0.32); coup(0.04, 'bandpass', 1800, 1200, 0.24, 0.002, 0.09); if (avant) return;
  coup(0.3, 'lowpass', 1100, 260, 0.5, 0.01, 0.1); for (let i = 0; i < 5; i++) coup(0.045, 'bandpass', 1500 + 420 * (i * 7 % 5), 900, 0.2 - 0.03 * i, 0.002, 0.26 + 0.11 * i);
}
/** Le sac passé sur le dos : toile et deux boucles. */
export function enfileSac(): void { coup(0.3, 'bandpass', 1300, 2100, 0.2, 0.1, 0.1); coup(0.025, 'highpass', 3600, 2600, 0.26, 0.002, 0.62); coup(0.025, 'highpass', 3900, 2900, 0.24, 0.002, 0.78); }
/** La voile s'ouvre : le paquet file (0,2 s), puis la toile claque et prend l'air. */
export function claqueVoile(): void { coup(0.24, 'highpass', 1500, 4200, 0.2, 0.15); coup(0.17, 'lowpass', 2400, 240, 1, 0.006, 0.22); coup(0.5, 'lowpass', 420, 130, 0.6, 0.02, 0.24); }
/** Les pieds touchent. `force` : 0,4 deux pas sous la voile, 0,8 roulade. */
export function touchArc(force = 0.4): void { thud(0.6 * force); coup(0.22, 'bandpass', 1100, 500, 0.3 * force, 0.02, 0.03); }
/** « Trop tard » : la toile s'abat en tas, puis froisse. */
export function tasDeToile(): void { thud(0.4); coup(0.45, 'lowpass', 1500, 260, 0.5, 0.05); for (let i = 0; i < 4; i++) coup(0.28, 'bandpass', 1700 - 180 * i, 2300, 0.13, 0.12, 0.6 + 0.42 * i); }
export function finSonArc(): void {
  for (const v of [vent, toile]) if (v) { v.s.stop(); v.g.disconnect(); }
  houle?.stop(); vent = toile = houle = null; battu = -9;
}
