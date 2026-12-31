// T1254 : la neige de la Butte, partie pure : où attendent les skis, et ce que la neige rend solide. À pied, la piste est fermée : le manteau
// (jusqu'à 11 m d'épaisseur au pied du grand mur) est un obstacle plein, bordé de filets ; ailleurs la neige est peinte, on marche sur le
// sol ordinaire. Le skieur (`shared/bosses.ts`) ne lit pas ces solides. Notice : docs/domaines/jeu/neige-butte.md.
import { altitudeNeige, PISTE, REPERE, versJeu, versLieu } from './bosses';
import * as det from './maths';
import { SOLIDS, STATICS, type BoxShape, type SolidShape } from './world';

/** Les skis, contre le mur de la gare basse qui tourne le dos à l'escalier (repère du lieu ; `z` : le relief là, que rien ne donne encore quand le lieu se monte) ; portée du bouton (m). */
export const SKIS_CACHES = { u: -37.7, v: -5, z: 9.23, portee: 1.6 } as const;
/** Le manteau dépasse la piste : en haut il se fond dans l'escalier du parvis, en bas il finit derrière les bottes ; `bord` : talus de chaque côté. */
export const MANTEAU = { haut: 144.5, bas: -21.5, bord: 0.6, filet: 1.15 } as const;
const PAS = 6, P = { x: 0, y: 0 }, CAP = REPERE.cap * Math.PI / 180, CA = det.cos(CAP), SA = det.sin(CAP);

/** Le passage qui mène aux skis, entre le flanc de la gare basse et la butte : la seule aire que la neige ajoute au lieu, été comme hiver. */
export function airesNeige(): BoxShape[] { const c = versJeu(-35.8, -7.25, { x: 0, y: 0 }); return [{ kind: 'box', x: c.x, y: c.y, hw: 1.8, hh: 6.25, tag: 'neige-passage', ca: CA, sa: SA }]; }
/** Le joueur en (x, y) est-il à portée des skis ? */
export function presDesSkis(x: number, y: number): boolean {
  versLieu(x, y, P); const u = P.x - SKIS_CACHES.u, v = P.y - SKIS_CACHES.v;
  return u * u + v * v < SKIS_CACHES.portee * SKIS_CACHES.portee;
}
/** Hors de la butte (bords du lieu, 12 m de marge) : l'été revient d'un coup, quelle que soit la façon de partir. */
export function horsButte(x: number, y: number): boolean {
  versLieu(x, y, P); return P.x < -76 || P.x > 74 || P.y < -64 || P.y > 192;
}
/** Un passant en (x, y) serait-il pris dans le manteau, ou à moins de 30 cm ? */
export function dansManteau(x: number, y: number): boolean {
  versLieu(x, y, P); return P.x > PISTE.u0 - MANTEAU.bord - 0.3 && P.x < PISTE.u1 + MANTEAU.bord + 0.3 && P.y > MANTEAU.bas - 0.3 && P.y < MANTEAU.haut + 0.3;
}
/** `long` : une seule boîte pour les marcheurs, sinon qui se trouve dessous quand elle tombe serait repoussé d'un tronçon à l'autre ; `troncons` :
 *  la même emprise par morceaux, chacun à l'altitude de sa neige, pour ce qui vole. */
function manteau(): { long: SolidShape; troncons: SolidShape[] } {
  const hw = (PISTE.u1 - PISTE.u0) / 2 + MANTEAU.bord, tag = 'neige-piste', boite = (v0: number, v1: number, z: number): SolidShape => { const c = versJeu(PISTE.milieu, (v0 + v1) / 2, { x: 0, y: 0 }); return { kind: 'box', x: c.x, y: c.y, hw, hh: (v1 - v0) / 2, ca: CA, sa: SA, tag, z, horsVoitures: true }; };
  const troncons: SolidShape[] = []; for (let v: number = MANTEAU.bas; v < MANTEAU.haut; v += PAS) { const w = Math.min(MANTEAU.haut, v + PAS); troncons.push(boite(v, w, Math.max(altitudeNeige(PISTE.milieu, v), altitudeNeige(PISTE.milieu, w)) + MANTEAU.filet)); }
  return { long: boite(MANTEAU.bas, MANTEAU.haut, troncons[troncons.length - 1].z), troncons };
}
const { long, troncons } = manteau();
/** Pose le manteau solide, ou le retire. Sans effet si c'est déjà fait. */
export function poserNeigeButte(on: boolean): void {
  const i = STATICS.indexOf(long); if (on === i >= 0) return;
  if (on) { STATICS.push(long); SOLIDS.push(...troncons); return; }
  STATICS.splice(i, 1); for (const b of troncons) { const k = SOLIDS.indexOf(b); if (k >= 0) SOLIDS.splice(k, 1); }
}
