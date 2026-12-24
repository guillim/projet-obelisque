// Nuit du passage secret (Paul, 23 déc.) : quatre gros éléphants de fête qui courent en rond en crachant du feu par la trompe, et un feu
// d'artifice tiré tout autour de la place. Animaux fantastiques et dessins originaux. Ici, la partie pure : piste, foulée, salves,
// calendrier des fusées. Comme le reste du festival, c'est la nuit de chaque téléphone : rien n'est relayé.
import * as det from './maths';
import { surTrace, tracer, type Boucle } from './festival';

// --- Éléphants ---
/** Piste : entre la voiture-son et le robot, à l'intérieur de la grande boucle des vélos et autour de la petite. */
export const PISTE: Boucle = [35, 46, -22.5, 31, 5, 1];
const TRACE = tracer(PISTE);
export const PISTE_L = TRACE.L;
/** Un éléphant : place sur la piste (m), taille (1 : 3,2 m au garrot), décalage de ses salves (s), couleurs du tapis et des lumières. */
export interface Elephant { s0: number; taille: number; dec: number; tapis: number; lum: number }
export const ELEPHANTS: Elephant[] = [
  { s0: 0, taille: 1.12, dec: 0, tapis: 0x7a1f8f, lum: 0xff3fd2 }, { s0: PISTE_L * 0.22, taille: 0.94, dec: 2.3, tapis: 0x0f6f7a, lum: 0x2fe4ff },
  { s0: PISTE_L * 0.5, taille: 1.04, dec: 1.1, tapis: 0xa8401a, lum: 0xffb020 }, { s0: PISTE_L * 0.72, taille: 0.98, dec: 3.4, tapis: 0x24408f, lum: 0x39ff6a }];
/** Allure (m/s) : la course d'un vrai éléphant ; tous la même, personne ne rattrape personne. */
export const ELEPHANT_V = 6.8;
/** Emprise au sol, à la taille 1 : deux cercles de ce rayon, à ± cet écart le long du corps (m). */
export const ELEPHANT_R = 1.25, ELEPHANT_E = 1.25;
/** `dans` : objet à remplir (appels faits à chaque pas ou image) ; sans lui, un objet neuf. */
export const posElephant = (b: Elephant, t: number, dans?: { x: number; y: number; h: number }) => surTrace(TRACE, b.s0 + ELEPHANT_V * t, dans);

const LIGNE = Array.from({ length: Math.ceil(PISTE_L) }, (_, k) => surTrace(TRACE, k * PISTE_L / Math.ceil(PISTE_L)));   // la piste, un point par mètre
/** Quelqu'un debout en (x, y) serait sur le chemin des éléphants (le plus gros, plus un corps). */
export function surPiste(x: number, y: number): boolean {
  const r = ELEPHANT_R * 1.12 + 0.4; for (const p of LIGNE) if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r && det.hypot(p.x - x, p.y - y) < r) return true;
  return false;
}

/** Foulée (m) à la taille 1 ; chaque pied est posé la moitié du temps et ne glisse pas. */
export const FOULEE = 3.3;
/** Phase d'appui de chaque pied (avant gauche, avant droit, arrière gauche, arrière droit) : l'ordre du pas de l'éléphant, gardé en course. */
const PHASE = [0.25, 0.75, 0, 0.5];
/** Pied `k` à l'instant t : avancée par rapport à la hanche et hauteur (m, à la taille 1). */
export function pied(b: Elephant, k: number, t: number, dans: { u: number; z: number } = { u: 0, z: 0 }): { u: number; z: number } {
  const p = ((t * ELEPHANT_V / (FOULEE * b.taille) + PHASE[k] + b.dec) % 1 + 1) % 1, d = FOULEE / 4;
  if (p < 0.5) { dans.u = d - 4 * d * p; dans.z = 0; return dans; }                            // à l'appui : il recule à la vitesse du sol
  const q = (p - 0.5) * 2; dans.u = -d + 2 * d * q * q * (3 - 2 * q); dans.z = 0.55 * det.sin(Math.PI * q); return dans;
}

/** Salves : une toutes les `periode` s, `tenue` s de feu ; la trompe se lève juste avant. */
export const SALVE = { periode: 4.6, leve: 0.7, tenue: 1.7, fin: 0.5 };
const phase = (b: Elephant, t: number) => (((t + b.dec) % SALVE.periode) + SALVE.periode) % SALVE.periode;
/** Trompe levée, 0 (elle pend) à 1 (droit devant, prête à cracher). */
export function trompe(b: Elephant, t: number): number {
  const p = phase(b, t), fin = SALVE.leve + SALVE.tenue + SALVE.fin, k = p < SALVE.leve ? p / SALVE.leve : p < fin ? 1 : Math.max(0, 1 - (p - fin) / 0.8);
  return k * k * (3 - 2 * k);
}
/** Force du feu, 0 à 1. */
export function feuElephant(b: Elephant, t: number): number {
  const p = phase(b, t) - SALVE.leve; if (p < 0 || p > SALVE.tenue + SALVE.fin) return 0;
  return p < 0.15 ? p / 0.15 : p < SALVE.tenue ? 1 : Math.max(0, 1 - (p - SALVE.tenue) / SALVE.fin);
}

// --- Feu d'artifice : un cycle qui se répète, des fusées une à une puis un bouquet ---
export const PIVOINE = 0, SAULE = 1, ANNEAU = 2, PALMIER = 3, COEUR = 4;
/** Une fusée : départ dans le cycle (s), pied du tir (m), hauteur d'éclatement (m), forme, deux couleurs, rayon (m), graine. */
export interface Fusee { t: number; x: number; y: number; z: number; forme: number; c1: number; c2: number; r: number; g: number }
export const CYCLE = 42, MONTEE = 1.5;
/** Durée de vie des étincelles (s), par forme. */
export const VIE = [2.4, 3.6, 2.2, 3.0, 2.6];
/** Plus de fusées à la fois que cela : les suivantes attendent leur tour (places du maillage). */
export const FUSEES_MAX = 14;
const TONS = [0xff4040, 0xffc040, 0x40ff70, 0x40c8ff, 0xc060ff, 0xff60c0, 0xfff0d0];
export const FUSEES: Fusee[] = (() => {
  let s = 0x51f15e; const h = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }, out: Fusee[] = [];
  const tir = (t: number, forme: number, az: number, z: number, r: number) => {
    const c = Math.floor(h() * 7), d = 145 + 20 * h();   // au-delà des façades : on les voit par-dessus les toits
    out.push({ t, x: 12 + det.cos(az) * d, y: det.sin(az) * d, z, forme, c1: forme === SAULE ? 0xffb850 : forme === COEUR ? 0xff3060 : TONS[c], c2: TONS[(c + 2 + Math.floor(h() * 4)) % 7], r, g: h() });
  };
  const suite = [PIVOINE, SAULE, ANNEAU, PIVOINE, PALMIER, PIVOINE, COEUR, SAULE, PIVOINE, ANNEAU, PALMIER, PIVOINE, SAULE, COEUR, PIVOINE, ANNEAU, PIVOINE, PALMIER, PIVOINE, SAULE, COEUR, PIVOINE, ANNEAU, PIVOINE, SAULE];
  suite.forEach((f, i) => tir(i * 1.25 + 0.4 * h(), f, i * 2.4 + 0.5 * h(), 44 + 16 * h(), 21 + 2 * h()));   // l'angle d'or : toujours une devant soi
  for (let i = 0; i < 16; i++) tir(32 + i * 0.36, i % 4 === 3 ? SAULE : i % 5 === 2 ? PALMIER : PIVOINE, i * Math.PI / 4 + 0.3 * h(), 45 + 32 * h(), 22 + 2 * h());
  return out;
})();
/** Temps écoulé depuis le départ de la fusée `f` à l'instant t (s) ; négatif : pas encore tirée ou déjà éteinte. */
export function ageFusee(f: Fusee, t: number): number {
  const a = (((t - f.t) % CYCLE) + CYCLE) % CYCLE; return a < MONTEE + VIE[f.forme] ? a : -1;
}
