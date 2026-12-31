// Les feuilles de records au dos des cabines (T775), sans DOM ni rendu : ce qu'on y écrit, quand on les dessine, et la lecture
// (derrière la cabine, le bouton « Regarder » amène la caméra à la feuille, « Dézoomer » la ramène). Branché par jeu/feuilles.ts.
import { CABINE_DEMI, COURSE, GIVREE, TOUTES_CABINES } from '@shared/passage';
import { EPREUVE_GP, type EpreuveRec } from '@shared/records';
import { fmtTime } from '@shared/lap';
import { hypot } from '@shared/maths';
import type { Bloc, Contenu } from '../decor/feuille-records';
import { t } from './langue';

export const AFFICHEES: readonly { i: number; epreuves: readonly EpreuveRec[] }[] = [{ i: COURSE, epreuves: [EPREUVE_GP] }, { i: GIVREE, epreuves: ['sprint', 'individuelle', 'groupe'] }];

/** Le contenu d'une feuille ; `duree` : le temps comme l'écrit le stade de biathlon. */
export function contenu(i: number, meilleurs: (id: EpreuveRec) => readonly [string, number][], duree: (s: number) => string): Contenu {
  const bloc = (id: EpreuveRec, titre: string, f: (s: number) => string): Bloc => ({ titre, lignes: meilleurs(id).map(([nom, s]) => [nom, f(s)] as const) });
  // le temps est sur chaque ligne : la phrase « Meilleur tour {t} » s'arrête avant lui
  if (i === COURSE) return { titre: 'GRAND PRIX', blocs: [bloc(EPREUVE_GP, t('meilleurTour').replace(/\s*\{t\}/, ''), fmtTime)] };
  return { titre: t('biathlon'), blocs: [bloc('sprint', t('sprint'), duree), bloc('individuelle', t('individuelle'), duree), bloc('groupe', t('groupe'), duree)] };
}

/** Place par rapport au dos de la cabine `i` : `s` m derrière la paroi (négatif devant), `l` m de côté. */
export function auDos(i: number, x: number, y: number, o = { s: 0, l: 0 }): { s: number; l: number } {
  const c = TOUTES_CABINES[i], ux = Math.cos(c.h), uy = Math.sin(c.h), dx = x - c.x, dy = y - c.y;
  o.s = -(dx * ux + dy * uy) - CABINE_DEMI; o.l = dy * ux - dx * uy; return o;
}

/** Une feuille est dessinée à moins de VUE m de la caméra (et s'efface MARGE m plus loin), et seulement si la caméra en voit la face. */
export const VUE = 60, MARGE = 4;
export function visible(i: number, camX: number, camY: number, avant: boolean): boolean {
  const c = TOUTES_CABINES[i]; return auDos(i, camX, camY).s > 0 && hypot(camX - c.x, camY - c.y) < VUE + (avant ? MARGE : 0);
}

/** Où le bouton « Regarder » s'offre : derrière la cabine, vue tournée de son côté ; offert, la place est plus large (aucun battement au bord). */
export const LIT = { s: 2.4, l: 1, cos: 0.2 }, LIT_MARGE = { s: 0.3, l: 0.25, cos: 0.3 };
export function peutLire(i: number, x: number, y: number, lacet: number, avant: boolean): boolean {
  const { s, l } = auDos(i, x, y), k = avant ? 1 : 0;
  return s > 0 && s < LIT.s + k * LIT_MARGE.s && Math.abs(l) < LIT.l + k * LIT_MARGE.l && Math.cos(lacet - TOUTES_CABINES[i].h) > LIT.cos - k * LIT_MARGE.cos;
}
/** Durée du trajet de la caméra (s), au retour aussi. */
export const TRAJET = 0.6;
/** Recul de la caméra devant la feuille (m) : elle tient alors 82 % de la hauteur de l'image, au champ de vision du jeu à pied. */
export const RECUL_LECTURE = 0.63;
/** Une personne n'est plus dessinée quand la caméra est à moins de PRES m d'elle ; devant la feuille, dans le couloir de `COTE` m de part et d'autre, plus large que l'image. */
export const PRES = 0.8, COTE = 1.1;

/** `offerte` : la feuille que le bouton propose (-1 : aucune). `ouverte` : lecture demandée. `i`, `k` : feuille lue et avancement de la caméra, de 0 (vue du jeu) à 1.
 *  `relache` : le stick a été lâché depuis l'appui ; alors seulement, le pousser rend la vue (on peut appuyer en arrivant). */
export interface Lecture { offerte: number; ouverte: boolean; relache: boolean; i: number; k: number }
export const lecture = (): Lecture => ({ offerte: -1, ouverte: false, relache: false, i: -1, k: 0 });
/** Un pas de simulation. `libre` : à pied, à Paris, rien ne me retient ; `pousse` : je pousse le stick. */
export function pasLecture(q: Lecture, x: number, y: number, lacet: number, libre: boolean, pousse: boolean): void {
  let o = -1;
  if (libre) for (const a of AFFICHEES) if (peutLire(a.i, x, y, lacet, a.i === q.offerte)) o = a.i;
  q.offerte = o;
  if (!pousse) q.relache = true;
  if (q.ouverte && (o !== q.i || (pousse && q.relache))) q.ouverte = false;
}
/** Le bouton : lire la feuille offerte, ou rendre la vue. Pendant le retour d'une feuille, l'autre n'est jamais à portée. */
export function appuyer(q: Lecture): void {
  if (q.ouverte) q.ouverte = false; else if (q.offerte >= 0) { q.ouverte = true; q.relache = false; q.i = q.offerte; }
}
/** Une image : la caméra avance vers la feuille ou en revient. */
export function avancer(q: Lecture, dt: number): void { q.k = q.ouverte ? Math.min(1, q.k + dt / TRAJET) : Math.max(0, q.k - dt / TRAJET); }
/** Le trajet adouci. */
export const doux = (k: number): number => k * k * (3 - 2 * k);
