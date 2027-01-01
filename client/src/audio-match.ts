// T1399 : les sons du match, tous synthétisés (modèle : audio-pigeon.ts). Ils vont droit à `ctx.destination`, jamais par les fonctions de audio.ts :
// la ville y est coupée tant qu'on joue (`couperVille`). La foule est un bruit filtré qui monte avec le danger : aucun chant, aucune voix.
import { EV, EV_N, type Match } from '@shared/match-types';
import { coupures, sonCommun } from './audio';

interface Foule { ctx: BaseAudioContext; source: AudioBufferSourceNode; grave: GainNode; clair: GainNode; clameur: GainNode }
let foule: Foule | null = null, inscrit = false;
/** Niveaux de la foule au repos et au plus fort : la rumeur grave, puis le souffle clair. */
const GRAVE = [0.05, 0.13] as const, CLAIR = [0.006, 0.06] as const;

/** Sans le permis du son, on réessaie au pas suivant. À part d'`installer`, dont les fonctions internes coûteraient un objet par appel. */
function ouvrir(): Foule | null { const c = sonCommun(); return c?.bruit ? installer(c.ctx, c.bruit) : null; }
/** La foule s'installe : trois filtres sur la même boucle de bruit, pour tout le match. */
function installer(ctx: BaseAudioContext, bruit: AudioBuffer): Foule {
  if (!inscrit) { inscrit = true; coupures.push(taire); }
  const source = ctx.createBufferSource(); source.buffer = bruit; source.loop = true;
  const voie = (type: BiquadFilterType, f: number, q: number): GainNode => { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; source.connect(b).connect(g).connect(ctx.destination); return g; };
  foule = { ctx, source, grave: voie('bandpass', 330, 0.7), clair: voie('bandpass', 980, 0.8), clameur: voie('bandpass', 640, 0.55) };
  source.start(); return foule;
}
/** Bouton muet, page cachée : le silence tout de suite. La foule reprend d'elle-même au pas suivant, comme le reste du jeu. */
function taire(): void { if (foule) for (const g of [foule.grave, foule.clair, foule.clameur]) { g.gain.cancelScheduledValues(0); g.gain.value = 0; } }
/** Fin du match : plus aucun nœud. */
export function fermerSons(): void { if (!foule) return; taire(); foule.source.stop(); foule.source.disconnect(); foule = null; }

/** La clameur : monte en `a` s jusqu'à `vol`, puis retombe en `d` s. */
function clamer(vol: number, a: number, d: number): void {
  if (!foule) return; const g = foule.clameur.gain, t = foule.ctx.currentTime;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(vol, t + a); g.linearRampToValueAtTime(0, t + a + d);
}
/** Une note qui s'éteint, de f0 à f1. */
function note(f0: number, f1: number, d: number, vol: number, retard = 0, type: OscillatorType = 'sine'): void {
  if (!foule) return; const { ctx } = foule, t = ctx.currentTime + retard, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
}
/** Un souffle de bruit filtré, de f0 à f1. */
function souffle(type: BiquadFilterType, f0: number, f1: number, d: number, vol: number): void {
  const c = sonCommun(); if (!c || !c.bruit) return; const { ctx, bruit } = c, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = bruit; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); s.connect(f).connect(g).connect(ctx.destination); s.start(t, Math.random()); s.stop(t + d + 0.02);
}
/** Le sifflet à bille : deux notes voisines, hachées vite. */
function siffler(d: number, retard = 0): void {
  if (!foule) return; const { ctx } = foule, t = ctx.currentTime + retard, g = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.015); g.gain.setValueAtTime(0.07, t + d - 0.04); g.gain.linearRampToValueAtTime(0, t + d);
  l.frequency.value = 38; a.gain.value = 0.045; l.connect(a).connect(g.gain); l.start(t + 0.015); l.stop(t + d - 0.04); g.connect(ctx.destination);
  for (const f of [2850, 3060]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + d); }
}

/** Après chaque pas : la foule suit le danger `k` (0 à 1), et chaque événement du pas a son bruit (`m.ev` est vidé au pas suivant). */
export function sonsDuPas(m: Match, k: number): void {
  const f = foule ?? ouvrir(); if (!f) return;
  f.grave.gain.value = GRAVE[0] + (GRAVE[1] - GRAVE[0]) * k; f.clair.gain.value = CLAIR[0] + (CLAIR[1] - CLAIR[0]) * k * k;
  for (let i = 0; i < m.nEv; i++) {
    const e = m.ev[i * EV_N];
    if (e === EV.frappe) { note(165, 52, 0.13, 0.5); souffle('lowpass', 1900, 500, 0.06, 0.3); clamer(0.16, 0.12, 0.9); }
    else if (e === EV.passe) { note(150, 70, 0.07, 0.22); souffle('lowpass', 1300, 500, 0.035, 0.12); }
    else if (e === EV.controle) note(120, 70, 0.05, 0.09);
    else if (e === EV.rebond) note(105, 60, 0.06, 0.1);
    else if (e === EV.tacle) souffle('bandpass', 1500, 500, 0.3, 0.16);
    else if (e === EV.arret) { note(210, 90, 0.07, 0.35); souffle('bandpass', 900, 500, 0.07, 0.25); clamer(0.2, 0.08, 1.4); }
    else if (e === EV.poteau) { note(742, 735, 0.7, 0.16); note(1963, 1950, 0.45, 0.09); note(3517, 3500, 0.25, 0.05); note(180, 70, 0.08, 0.3); clamer(0.22, 0.06, 1.3); }
    else if (e === EV.filet) souffle('highpass', 2400, 5200, 0.34, 0.14);
    else if (e === EV.occasion) clamer(0.2, 0.1, 1.5);
    // le Parc ne se lève que pour le PSG, qui marque toujours du côté +x
    else if (e === EV.but) { if (m.ev[i * EV_N + 2] > 0) clamer(0.42, 0.1, 5); else clamer(0.1, 0.2, 1.2); }
    else if (e === EV.sifflet) siffler(0.35);
    else if (e === EV.periode) { siffler(0.3, 0.5); siffler(0.7, 0.9); }
    else if (e === EV.fin) { siffler(0.3, 0.5); siffler(0.3, 0.9); siffler(1, 1.3); clamer(m.score[0] > m.score[1] ? 0.42 : 0.12, 0.4, 6); }
  }
}
