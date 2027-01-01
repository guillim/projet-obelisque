// T326 : côté jeu des trottinettes (règles : shared/trottinette.ts ; docs/domaines/jeu.md) : la mienne, celles que roulent les autres
// joueurs (reconnus à la hauteur de leur genre, shared/montures.ts), les gens qu'on heurte, et ce que le dessin lit.
import { hypot } from '@shared/maths';
import { G_SCOOTER, GENRES, genreDe } from '@shared/montures';
import { aDeuxRoues, chezElle, descendre, ecartee, emprunter, lacher, M_MONTE, M_RIEN, M_ROULE, makeDeuxRoues, makeMonture, makeParc, makeScooters, makeTrotts, makeVelos, monter, pasTrott, placeLibre, poidsTrott, prendre, rendre, trottProche, veillerZone, type Autour, type Pose2 } from '@shared/trottinette';
import { dansAire } from '@shared/zones';
import { floorPed, memeNiveau, staggerPed } from '@shared/punch';
import { free } from '@shared/actor';
import { BODY_R, knockPed } from '@shared/peds';
import { FAUCHE_V } from '@shared/contacts';
import { aloft, flying, holding } from '@shared/balloon';
import { nearCrowd, SPEC_N, SPEC_R } from '@shared/concert';
import { assiette } from '@shared/pentes';
import { pencher } from './assiette';
import type { Pose } from '../people';
import { thud } from '../audio';
import { enNoel } from '../decor/noel';
import { roues } from './partage';
import { guidon, menerGuidon, montrerGuidons, type Guidon } from '../guidon';
import { ai, allCarStates, crowd, DT, meBody, PED_N, peds, shown, specPos, walker, world } from './monde';
import { nowMs, setShake, shake } from './etat';
import { remotes } from './reseau';
import { barrieres } from './zones';
import { partPermise } from '@shared/portes';
import { mode } from './voiture';
import { lulled } from './calins';
import { gensAutour, promote, specSkip } from './foule';
import { knockKey } from './plaquage';
import { jeSuisAssis } from './siege';
import { enTir } from './biathlon';

const RUE = makeDeuxRoues(world.props);
export const trotts = [...makeTrotts(), ...makeParc(), ...makeVelos(), ...makeScooters(), ...RUE], maTrott = makeMonture();
roues.liste = trotts;
/** Heurter quelqu'un : au-delà de V_HEURT on titube tous les deux, au-delà de V_TOMBE on tombe (m/s). */
export const V_HEURT = 3, V_TOMBE = 5;
const gens: number[] = [];
let autour: Autour | null = null;
function voisins(x: number, y: number): Autour { autour ??= { cars: allCarStates, props: world.props, gens, n: 0 }; autour.n = gensAutour(x, y, 8, gens); return autour; }

/** T1315 : mon guidon ; celui d'un autre joueur est dans sa `Distante`. */
const monGuidon = guidon();
const rueDe = (k: number): number => (k >= DEBUT_RUE ? k - DEBUT_RUE : -1);
/** Tour de mon pédalier (rad). */
let phase = 0;
/** Moteur de mon engin : [boîte de son (0 : aucun), vitesse, gaz]. */
const regime = [0, 0, 0];
export function regimeMonture(): readonly number[] {
  const g = GENRES[maTrott.genre], w = maTrott.e === M_RIEN ? 0 : g.moteur, v0 = regime[1];
  regime[0] = w; regime[1] = maTrott.v; regime[2] = w && maTrott.v > Math.max(1, v0 - 0.01) ? 0.4 + 0.6 * maTrott.v / g.v : 0;
  return regime;
}
/** Rang du premier scooter ou moto garé de la place dans `trotts` ; les suivants dans l'ordre de DEUX_ROUES. */
export const DEBUT_RUE = trotts.length - RUE.length;
export const enTrott = (): boolean => maTrott.e !== M_RIEN;
/** La trottinette que mon personnage peut prendre, -1 : aucune. */
export function trottOfferte(): number {
  if (mode !== 'foot' || maTrott.e !== M_RIEN || !free(meBody) || lulled() || meBody.sur > 0 && !walker.z || flying(meBody.fly) || holding(meBody.fly) || jeSuisAssis() || enNoel()) return -1;
  return trottProche(trotts, walker.x, walker.y);
}
/** Le bouton : en descendre, ou monter sur celle à portée. Faux : ni l'un ni l'autre, l'appui sert à autre chose. */
export function boutonTrott(): boolean {
  if (maTrott.e !== M_RIEN) { descendre(maTrott); return true; }
  const k = trottOfferte(); if (k < 0) return false;
  monter(maTrott, trotts, k, walker.x, walker.y); return true;
}
export function descente(): void { lacher(maTrott, trotts, walker, voisins(walker.x, walker.y)); }

// Quelqu'un droit devant, à moins d'un pas : on se heurte, et la trottinette reste là.
const devant = (x: number, y: number) => {
  const dx = x - walker.x, dy = y - walker.y, c = Math.cos(walker.h), s = Math.sin(walker.h), av = dx * c + dy * s;
  const g = GENRES[maTrott.genre], nez = g.caisse[0] ?? [0, 0];
  return av > 0 && av < 1.05 + nez[0] && Math.abs(dy * c - dx * s) < 0.6 + Math.abs(nez[1]);
};
// Un quad, une rosalie (Paul, 25 déc. : « ça doit pouvoir dégommer un passant ») : tous ceux que l'avant touche volent, et l'engin
// ralentit à peine, comme une voiture (pas.ts). Rend vrai si quelqu'un a été fauché.
function faucher(): boolean {
  const g = GENRES[maTrott.genre], v0 = maTrott.v; if (v0 <= FAUCHE_V) return false;
  const c = Math.cos(walker.h), s = Math.sin(walker.h), nez = g.caisse[0][0] + 0.35;
  const touche = (x: number, y: number, r: number) => { const dx = x - walker.x, dy = y - walker.y, av = dx * c + dy * s; return av > -0.3 && av < nez + r + v0 * DT && Math.abs(dy * c - dx * s) < g.r + r - 0.1; };
  // un peu vers le côté où il se trouve : il ne retombe pas sous les roues
  const jette = (x: number, y: number, vole: (vx: number, vy: number) => void) => {
    const cote = ((y - walker.y) * c - (x - walker.x) * s) >= 0 ? 1 : -1, f = v0 * 1.05 + 1, l = v0 * 0.25 * cote;
    vole(c * f - s * l, s * f + c * l); maTrott.v *= 0.95;
  };
  for (let i = 0; i < PED_N; i++) {
    const p = peds[i]; if (!shown(i) || p.down > 0 || aloft(p.fly) || !memeNiveau(meBody, p) || !touche(p.st.x, p.st.y, BODY_R)) continue;
    jette(p.st.x, p.st.y, (vx, vy) => knockKey(i, vx, vy));
  }
  if (nearCrowd(crowd, walker.x, walker.y, nez + 1)) for (let i = 0; i < crowd.n; i++) {
    if (specSkip(i) || crowd.assis?.[i] || !touche(specPos[i].x, specPos[i].y, SPEC_R)) continue;
    const p = promote(i); if (p < 0) break;
    jette(specPos[i].x, specPos[i].y, (vx, vy) => knockPed(peds[p], vx, vy));
  }
  if (maTrott.v === v0) return false;
  thud(Math.min(1, v0 / 9)); setShake(Math.max(shake, Math.min(0.7, v0 / 16)));
  return true;
}
function heurter(): boolean {
  if (GENRES[maTrott.genre].lourd) { faucher(); return false; }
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
  // B770 : en selle, on me frappe et on m'étreint comme à pied (le coup me fait descendre, ci-dessus)
  meBody.enSelle = maTrott.e !== M_RIEN;
  if (maTrott.e === M_RIEN) return false;
  if (maTrott.e !== M_MONTE && heurter()) return false;
  if (maTrott.v > 0) maTrott.v *= partPermise(walker.x, walker.y, Math.cos(walker.h) * maTrott.v, Math.sin(walker.h) * maTrott.v, 1.2, barrieres(), DT);   // T550
  const v = pasTrott(maTrott, trotts, walker, mx, my, voisins(walker.x, walker.y), DT);
  if (v > 0) {
    // jeté en arrière, loin de ce qu'on a heurté
    const c = Math.cos(walker.h), s = Math.sin(walker.h);
    descente(); knockPed(meBody, -c * v * 0.5, -s * v * 0.5); thud(1); setShake(Math.max(shake, 0.7));
    return false;
  }
  if (maTrott.e !== M_RIEN) menerGuidon(monGuidon, maTrott.genre, maTrott.k, rueDe(maTrott.k), walker.x, walker.y, walker.h, maTrott.v, maTrott.e === M_ROULE, nowMs, DT);
  if (maTrott.coup > 2) { thud(Math.min(1, maTrott.coup / 9)); setShake(Math.max(shake, Math.min(1, maTrott.coup / 12))); }   // arrêté net
  { const g = GENRES[maTrott.genre]; if (g.tour) phase += maTrott.v * DT * 6.283 / g.tour; }
  // aucun geste de mes mains ou de mes jambes pendant ce temps (poing, plaquage, câlin, siège, escalade)
  if (maTrott.e !== M_RIEN) meBody.lock = Math.max(meBody.lock, 2 * DT);
  return true;
}

// --- Les autres joueurs : k leur trottinette (-1 : aucune d'ici), u monte 0..1, de sa place, puis celle où elle est reposée ---
export interface Distante { genre: number; phase: number; k: number; u: number; de: Pose2 | null; x: number; y: number; h: number; roulis: number; roule: boolean; vu: boolean; /** Hauteur au-dessus du sol (saut, T594). */ z: number; guidon: Guidon }
export const distantes = new Map<number, Distante>();
/** La monture d'un autre joueur : le serveur ne sait rien des trottinettes, chaque téléphone déduit laquelle quitte sa place, même dans
 *  un lieu fermé ici ; à défaut, il en emprunte une quand l'autre la pose. */
function suivreDistants(vue: { x: number; y: number }): void {
  for (const e of distantes.values()) e.vu = false;
  for (let k = 0; k < remotes.length; k++) {
    const r = remotes[k], genre = r.m === 0 ? genreDe(r.fy) : -1, roule = genre >= 0;
    let e = distantes.get(r.id);
    if (roule && (!e || !e.roule || e.genre !== genre)) {
      if (e?.roule && e.k >= 0) rendre(trotts[e.k], chezElle(trotts[e.k]));
      let t = -1, bd = 2.5 + GENRES[genre].r;
      for (let i = 0; i < trotts.length; i++) { const d = hypot(trotts[i].x - r.x, trotts[i].y - r.y); if (!trotts[i].prise && trotts[i].genre === genre && d < bd) { bd = d; t = i; } }
      let de: Pose2 | null = null;
      if (t >= 0) { de = { x: trotts[t].x, y: trotts[t].y, h: trotts[t].h }; prendre(trotts[t]); }
      distantes.set(r.id, e = { genre, phase: 0, k: t, u: e ? e.u : 0, de, x: r.x, y: r.y, h: r.h, roulis: 0, roule: true, vu: true, z: 0, guidon: e ? e.guidon : guidon() });
    }
    if (!e) continue;
    e.vu = true;
    if (roule) {
      const d = Math.atan2(Math.sin(r.h - e.h), Math.cos(r.h - e.h)), v = hypot(r.x - e.x, r.y - e.y) / DT;
      const g = GENRES[e.genre], p = Math.abs(g.penche);
      e.roulis += (Math.max(-p, Math.min(p, Math.atan2(v * d / DT, 9.8) * 0.8)) * Math.sign(g.penche) - e.roulis) * 0.06;
      if (g.tour) e.phase += v * DT * 6.283 / g.tour;
      e.x = r.x; e.y = r.y; e.h = r.h; e.z = r.z; e.u = Math.min(1, e.u + DT / 0.4);
      menerGuidon(e.guidon, e.genre, e.k, rueDe(e.k), e.x, e.y, e.h, v, true, nowMs, DT);
    } else {
      if (e.roule) {
        e.roule = false; e.de = null;
        if (e.k < 0) { e.k = emprunter(trotts, e.genre, e.x, e.y, vue.x, vue.y); if (e.k >= 0) prendre(trotts[e.k]); }
        // sur un sol fermé ici, rien à chercher autour : elle attend là où il était
        if (e.k >= 0) { const t = trotts[e.k]; e.de = e.genre || !dansAire(r.x, r.y, 0) ? { x: e.x, y: e.y, h: e.h } : placeLibre(r, t, voisins(r.x, r.y)); rendre(t, e.de); }
      }
      // l'engin est reposé : ses mains le quittent pendant qu'il se redresse
      menerGuidon(e.guidon, e.genre, e.k, rueDe(e.k), e.x, e.y, e.h, 0, false, nowMs, DT);
      e.x = r.x; e.y = r.y; e.h = r.h; e.u -= DT / 0.4;
      if (e.u <= 0) distantes.delete(r.id);
    }
  }
  for (const [id, e] of distantes) if (!e.vu) { if (e.roule && e.k >= 0) rendre(trotts[e.k], chezElle(trotts[e.k])); distantes.delete(id); }
}

/** Glissement dessiné d'une trottinette repoussée par une voiture : ce qui reste à parcourir. */
export const glisses = trotts.map(() => ({ x: 0, y: 0 }));
/** Un pas pour les trottinettes posées : autres joueurs, voitures qui roulent dedans, zones refermées. `vue` : où je suis, à pied ou au volant. */
export function pasTrotts(vue: { x: number; y: number } = walker): void {
  if (remotes.length || distantes.size) suivreDistants(vue);
  for (let i = 0; i < trotts.length; i++) {
    const t = trotts[i], g = glisses[i];
    g.x *= 0.85; g.y *= 0.85;
    if (t.prise || t.garee) continue;
    // l'hiver, ceux de la place restent où ils sont, pris dans la glace ; laissé dans le jardin (le stade), chacun rentre
    if (t.genre >= G_SCOOTER) { if (enNoel() && t.x > 100) rendre(t, chezElle(t)); veillerZone(t, vue.x, vue.y); } else veillerZone(t, vue.x, vue.y, t.genre > 0 && enNoel()); if (t.absente) continue;
    for (let c = 0; c < allCarStates.length; c++) {
      const x = t.x, y = t.y;
      if (c >= allCarStates.length - ai.length && ai[c - (allCarStates.length - ai.length)].gone > 0) continue;
      const v = allCarStates[c];
      if (Math.abs(v.x - x) < 4 && Math.abs(v.y - y) < 4 && ecartee(t, v, voisins(x, y))) { g.x = x - t.x; g.y = y - t.y; thud(0.2); break; }
    }
  }
}

/** Ma pose sur la trottinette. */
const tenue = { p: 0, r: 0 };
export function poseMaTrott(q: Pose): Pose {
  const w = poidsTrott(maTrott);
  if (w <= 0) return q;
  // ni geste d'émoticône ni objet en main : les deux sont au guidon
  montrerGuidons(nowMs); q.trottBraq = monGuidon.a;
  q.trott = w; pencher(q, maTrott.roulis, maTrott.tenue); q.trottGenre = maTrott.genre; q.trottPhase = phase; q.speed = 0; q.emo = undefined; q.selfie = undefined; q.hold = false;
  return q;
}
export function poseTrottDe(id: number, q: Pose): Pose {
  const e = distantes.get(id); if (!e || e.u <= 0) return q;
  montrerGuidons(nowMs); q.trottBraq = e.guidon.a;
  q.trott = e.u * e.u * (3 - 2 * e.u); pencher(q, e.roulis, assiette(e.x, e.y, e.h, aDeuxRoues(e.genre), tenue)); q.trottGenre = e.genre; q.trottPhase = e.phase; q.speed = 0; q.emo = undefined; q.selfie = undefined; q.hold = false;
  return q;
}
/** Pour les tests. */
export const etatTrott = () => ({ e: maTrott.e, k: maTrott.k, v: maTrott.v, genre: maTrott.genre, trotts: trotts.map(t => ({ x: t.x, y: t.y, h: t.h, prise: t.prise, genre: t.genre, absente: t.absente })) });
