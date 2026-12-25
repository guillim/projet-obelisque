// T326 : côté jeu des trottinettes (règles : shared/trottinette.ts ; docs/domaines/jeu.md) : la mienne, celles que roulent les autres
// joueurs (reconnus à leur hauteur FY_TROTT), les gens qu'on heurte, et ce que le dessin lit.
import { hypot } from '@shared/maths';
import { chezElle, descendre, ecartee, FY_TROTT, lacher, M_MONTE, M_RIEN, makeMonture, makeTrotts, monter, pasTrott, placeLibre, poidsTrott, prendre, rendre, trottProche, type Autour, type Pose2 } from '@shared/trottinette';
import { floorPed, memeNiveau, staggerPed } from '@shared/punch';
import { free } from '@shared/actor';
import { knockPed } from '@shared/peds';
import { aloft, flying, holding } from '@shared/balloon';
import { nearCrowd, SPEC_N } from '@shared/concert';
import { dansAire } from '@shared/zones';
import type { Pose } from '../people';
import { thud } from '../audio';
import { enNoel } from '../decor/noel';
import { ai, allCarStates, crowd, DT, meBody, PED_N, peds, shown, specPos, walker, world } from './monde';
import { setShake, shake } from './etat';
import { remotes } from './reseau';
import { mode } from './voiture';
import { lulled } from './calins';
import { gensAutour, specSkip } from './foule';
import { knockKey } from './plaquage';
import { jeSuisAssis } from './siege';
import { enTir } from './biathlon';

export const trotts = makeTrotts(), maTrott = makeMonture();
/** Heurter quelqu'un : au-delà de V_HEURT on titube tous les deux, au-delà de V_TOMBE on tombe (m/s). */
export const V_HEURT = 3, V_TOMBE = 5;
const gens: number[] = [];
let autour: Autour | null = null;
function voisins(x: number, y: number): Autour { autour ??= { cars: allCarStates, props: world.props, gens, n: 0 }; autour.n = gensAutour(x, y, 8, gens); return autour; }

export const enTrott = (): boolean => maTrott.e !== M_RIEN;
/** La trottinette que mon personnage peut prendre, -1 : aucune. */
export function trottOfferte(): number {
  if (mode !== 'foot' || maTrott.e !== M_RIEN || !free(meBody) || lulled() || meBody.sur > 0 || flying(meBody.fly) || holding(meBody.fly) || jeSuisAssis() || enNoel()) return -1;
  return trottProche(trotts, walker.x, walker.y);
}
/** Le bouton : en descendre, ou monter sur celle à portée. Faux : ni l'un ni l'autre, l'appui sert à autre chose. */
export function boutonTrott(): boolean {
  if (maTrott.e !== M_RIEN) { descendre(maTrott); return true; }
  const k = trottOfferte(); if (k < 0) return false;
  monter(maTrott, trotts, k); return true;
}
function descente(): void { lacher(maTrott, trotts, walker, voisins(walker.x, walker.y)); }

// Quelqu'un droit devant, à moins d'un pas : on se heurte, et la trottinette reste là.
const devant = (x: number, y: number) => {
  const dx = x - walker.x, dy = y - walker.y, c = Math.cos(walker.h), s = Math.sin(walker.h), av = dx * c + dy * s;
  return av > 0 && av < 1.05 && Math.abs(dy * c - dx * s) < 0.6;
};
function heurter(): boolean {
  const v = maTrott.v; if (v <= V_HEURT) return false;
  const c = Math.cos(walker.h), s = Math.sin(walker.h), tombe = v > V_TOMBE;
  let touche = false;
  for (let i = 0; i < PED_N && !touche; i++) {
    const p = peds[i]; if (!shown(i) || p.down > 0 || p.duo !== 0 || aloft(p.fly) || !memeNiveau(meBody, p) || !devant(p.st.x, p.st.y)) continue;
    touche = true; if (tombe) knockKey(i, c * v * 0.6, s * v * 0.6); else staggerPed(p, c, s);
  }
  // un autre joueur ne reçoit rien de moi (le serveur n'accepte de choc que d'un conducteur) : moi seul tombe
  for (let k = 0; k < remotes.length && !touche; k++) { const r = remotes[k]; touche = r.m === 0 && r.tilt <= 0.3 && devant(r.x, r.y); }
  if (!touche && nearCrowd(crowd, walker.x, walker.y, 1.1)) for (let i = SPEC_N; i < crowd.n && !touche; i++) touche = !specSkip(i) && devant(specPos[i].x, specPos[i].y);
  if (!touche) return false;
  descente();
  if (tombe) floorPed(meBody, -c, -s); else staggerPed(meBody, -c, -s);
  thud(Math.min(1, v / 9)); setShake(Math.max(shake, 0.4));
  return true;
}

/** Un pas de simulation, avant celui de mon personnage. (mx, my) : le manche dans le repère du monde ; gene : autre chose conduit mon
 *  corps (passage, câlin, tir). Vrai : la trottinette le conduit. */
export function pasMaTrott(mx: number, my: number, gene: boolean): boolean {
  if (maTrott.e !== M_RIEN && (gene || mode !== 'foot' || lulled() || enTir() || meBody.down > 0 || meBody.stag > 0 || meBody.tk > 0 || meBody.duo !== 0 || meBody.tilt > 0.3 || flying(meBody.fly))) descente();
  if (maTrott.e === M_RIEN) return false;
  if (maTrott.e !== M_MONTE && heurter()) return false;
  const v = pasTrott(maTrott, trotts, walker, mx, my, voisins(walker.x, walker.y), DT);
  if (v > 0) {
    // jeté en arrière, loin de ce qu'on a heurté
    const c = Math.cos(walker.h), s = Math.sin(walker.h);
    descente(); knockPed(meBody, -c * v * 0.5, -s * v * 0.5); thud(1); setShake(Math.max(shake, 0.7));
    return false;
  }
  // aucun geste de mes mains ou de mes jambes pendant ce temps (poing, plaquage, câlin, siège, escalade)
  if (maTrott.e !== M_RIEN) meBody.lock = Math.max(meBody.lock, 2 * DT);
  return true;
}

// --- Les autres joueurs : k leur trottinette (-1 : aucune d'ici), u monte 0..1, de sa place, puis celle où elle est reposée ---
export interface Distante { k: number; u: number; de: Pose2 | null; x: number; y: number; h: number; roulis: number; roule: boolean; vu: boolean }
export const distantes = new Map<number, Distante>();
/** La monture d'un autre joueur : le serveur ne sait rien des trottinettes, chaque téléphone déduit laquelle quitte sa place. */
function suivreDistants(): void {
  for (const e of distantes.values()) e.vu = false;
  for (let k = 0; k < remotes.length; k++) {
    const r = remotes[k], roule = r.m === 0 && Math.abs(r.fy - FY_TROTT) < 0.004;
    let e = distantes.get(r.id);
    if (roule && (!e || !e.roule)) {
      let t = -1, bd = 2.5;
      for (let i = 0; i < trotts.length; i++) { const d = hypot(trotts[i].x - r.x, trotts[i].y - r.y); if (!trotts[i].prise && d < bd) { bd = d; t = i; } }
      let de: Pose2 | null = null;
      if (t >= 0) { de = { x: trotts[t].x, y: trotts[t].y, h: trotts[t].h }; prendre(trotts[t]); }
      distantes.set(r.id, e = { k: t, u: e ? e.u : 0, de, x: r.x, y: r.y, h: r.h, roulis: 0, roule: true, vu: true });
    }
    if (!e) continue;
    e.vu = true;
    if (roule) {
      const d = Math.atan2(Math.sin(r.h - e.h), Math.cos(r.h - e.h)), v = hypot(r.x - e.x, r.y - e.y) / DT;
      e.roulis += (Math.max(-0.26, Math.min(0.26, Math.atan2(v * d / DT, 9.8) * 0.8)) - e.roulis) * 0.06;
      e.x = r.x; e.y = r.y; e.h = r.h; e.u = Math.min(1, e.u + DT / 0.4);
    } else {
      if (e.roule) {
        e.roule = false; e.de = null;
        if (e.k >= 0) { const t = trotts[e.k]; e.de = placeLibre(r, t, voisins(r.x, r.y)); rendre(t, e.de); }
      }
      e.x = r.x; e.y = r.y; e.h = r.h; e.u -= DT / 0.4;
      if (e.u <= 0) distantes.delete(r.id);
    }
  }
  for (const [id, e] of distantes) if (!e.vu) { if (e.roule && e.k >= 0) rendre(trotts[e.k], chezElle(trotts[e.k])); distantes.delete(id); }
}

/** Glissement dessiné d'une trottinette repoussée par une voiture : ce qui reste à parcourir. */
export const glisses = trotts.map(() => ({ x: 0, y: 0 }));
/** Un pas pour les trottinettes posées : autres joueurs, voitures qui roulent dedans, zones refermées. */
export function pasTrotts(): void {
  if (remotes.length || distantes.size) suivreDistants();
  for (let i = 0; i < trotts.length; i++) {
    const t = trotts[i], g = glisses[i];
    g.x *= 0.85; g.y *= 0.85;
    if (t.prise) continue;
    // sa zone s'est refermée : elle rentre à sa place
    if (!dansAire(t.x, t.y, 0)) { rendre(t, chezElle(t)); continue; }
    for (let c = 0; c < allCarStates.length; c++) {
      const x = t.x, y = t.y;
      if (c >= allCarStates.length - ai.length && ai[c - (allCarStates.length - ai.length)].gone > 0) continue;
      const v = allCarStates[c];
      if (Math.abs(v.x - x) < 4 && Math.abs(v.y - y) < 4 && ecartee(t, v, voisins(x, y))) { g.x = x - t.x; g.y = y - t.y; thud(0.2); break; }
    }
  }
}

/** Ma pose sur la trottinette. */
export function poseMaTrott(q: Pose): Pose {
  const w = poidsTrott(maTrott);
  if (w <= 0) return q;
  // ni geste d'émoticône ni objet en main : les deux sont au guidon
  q.trott = w; q.trottRoulis = maTrott.roulis; q.speed = 0; q.emo = undefined; q.selfie = undefined; q.hold = false;
  return q;
}
export function poseTrottDe(id: number, q: Pose): Pose {
  const e = distantes.get(id); if (!e || e.u <= 0) return q;
  q.trott = e.u * e.u * (3 - 2 * e.u); q.trottRoulis = e.roulis; q.speed = 0; q.emo = undefined; q.selfie = undefined; q.hold = false;
  return q;
}
/** Pour les tests. */
export const etatTrott = () => ({ e: maTrott.e, k: maTrott.k, v: maTrott.v, trotts: trotts.map(t => ({ x: t.x, y: t.y, h: t.h, prise: t.prise })) });
