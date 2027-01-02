// T1401 : les gestes du match de football (shared/match-types.ts, GESTE), calculés : le paquet n'a ni passe, ni tacle, ni plongeon de gardien.
// Un geste est une suite de clés sur des canaux (bassin, buste, tête, chevilles, mains : table CLES), reliées sans dépassement ; un corps à
// deux os par membre les suit. Changer de geste garde l'écart des canaux et le résorbe : rien ne saute, même coupé au milieu.
// Repère du corps : avant (x), haut (y), droite (z), en mètres d'un corps dont le bassin est à HAUT_REF ; un côté est écrit, l'autre est son miroir.
// `foot` à 0 et aucun geste qui finit : chaque étape sort à sa première ligne, la pose de Paris n'est pas touchée.
import * as THREE from 'three';
import { DEVANCE } from '@shared/match-regles';
import { BALLE_R, GESTE, PAS, type Match } from '@shared/match-types';
import { META } from '../humans-data';
import { B, eul, NB, SUB, sstep } from './squelette';
import { deuxOs } from './deux-os';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';

/** Part du geste où le pied frappe le ballon (la même que dans shared/match.ts). */
export const CONTACT = 0.36;
const HAUT_REF = 0.93, RACCORD = 0.16, N_U = 64;
// membre qui va au ballon : ce qu'il peut s'écarter de sa clé (m) pour le pied, le corps entier, la main ; vitesse de cet écart (m/s)
const PORTEE = [0.75, 0.85, 0.7] as const, VIF = 7;
// plongeon du gardien (T1490) : il lit la trajectoire tant de secondes d'avance et se détend jusqu'à tant de mètres plus haut que sa pose
const VOIT = 0.3, HAUT_PLONGEON = 1;

/** Le ballon vu du joueur `i`, dans `out` (`Pose.footB`) : entre le pas d'avant et le pas courant, à la part `alpha`. */
export function ballonVu(out: Float32Array, m: Match, i: number, alpha: number): Float32Array {
  const b = m.balle, x = m.px[i] + (m.x[i] - m.px[i]) * alpha, y = m.py[i] + (m.y[i] - m.py[i]) * alpha;
  out[0] = b.px + (b.x - b.px) * alpha - x; out[1] = b.py + (b.y - b.py) * alpha - y; out[2] = b.pz + (b.z - b.pz) * alpha;
  out[3] = b.vx - (m.x[i] - m.px[i]) / PAS; out[4] = b.vy - (m.y[i] - m.py[i]) / PAS; out[5] = b.vz;
  return out;
}

// --- canaux ---
// bassin : place (x, z), hauteur (part de celle du repos), penché en avant, roulis à droite, lacet à gauche ; saut (m) ; j : part des jambes et du
// bassin tenue par le geste (0 : la foulée continue dessous). Buste par rapport au bassin, tête par rapport au buste : mêmes sens.
// pied R ou L : x, y au-dessus du sol, z, pointe vers le bas, pointe vers l'extérieur, genou vers l'extérieur.
// main R ou L : depuis le milieu des épaules, dans le repère du buste ; g : part où elle vise plutôt un point (gx, gy, gz) depuis la racine, en vrais mètres.
const NOMS = ['bx', 'by', 'bz', 'bp', 'br', 'bl', 'saut', 'j', 'sp', 'sr', 'sl', 'hp', 'hl',
  'Rx', 'Ry', 'Rz', 'Rp', 'Rl', 'Rg', 'Lx', 'Ly', 'Lz', 'Lp', 'Ll', 'Lg',
  'rx', 'ry', 'rz', 'rg', 'rgx', 'rgy', 'rgz', 'lx', 'ly', 'lz', 'lg', 'lgx', 'lgy', 'lgz'] as const;
type Canal = typeof NOMS[number];
type Cle = Partial<Record<Canal, number>>;
type Piste = readonly (readonly [number, Cle])[];
const NC = NOMS.length, K = Object.fromEntries(NOMS.map((n, i) => [n, i])) as Record<Canal, number>;
/** Debout, prêt. Un canal qu'une piste ne nomme pas garde cette valeur. */
const PRET: Readonly<Record<Canal, number>> = {
  bx: 0, by: 0.965, bz: 0, bp: 0.04, br: 0, bl: 0, saut: 0, j: 1, sp: 0.08, sr: 0, sl: 0, hp: -0.06, hl: 0,
  Rx: 0, Ry: 0, Rz: 0.12, Rp: 0, Rl: 0.1, Rg: 0.15, Lx: 0, Ly: 0, Lz: -0.12, Lp: 0, Ll: 0.1, Lg: 0.15,
  rx: 0.12, ry: -0.46, rz: 0.27, rg: 0, rgx: 0.32, rgy: 1.15, rgz: 0.13, lx: 0.12, ly: -0.46, lz: -0.27, lg: 0, lgx: 0.32, lgy: 1.15, lgz: -0.13,
};
/** Les deux mains au même endroit, de part et d'autre du ballon (racine, vrais mètres). */
const deux = (g: number, x: number, y: number, z = 0.12): Cle => ({ rg: g, lg: g, rgx: x, lgx: x, rgy: y, lgy: y, rgz: z, lgz: -z });
/** Les deux mains, symétriques, dans le repère du buste. */
const bras = (x: number, y: number, z: number): Cle => ({ rx: x, lx: x, ry: y, ly: y, rz: z, lz: -z });

// --- pistes : le pied droit frappe, la chute se fait à gauche ---
const PASSE = 0, FRAPPE = 1, CONTROLE = 2, TACLE = 3, RELEVE_TACLE = 4, TETE = 5, TOUCHE = 6, PLONGEON = 7, RELEVE_PLONGEON = 8, CAPTE_BAS = 9, CAPTE_HAUT = 10, DEGAGE = 11,
  VOLEE = 12, JOIE_SAUT = 13, JOIE_AILES = 14, DEPIT_TETE = 15, DEPIT_GENOUX = 16, SIFFLE = 17;
const FIN_TACLE: Cle = { bx: -0.3, by: 0.17, bp: -0.82, br: -0.42, bl: 0.2, sp: 0.3, sr: 0.12, sl: -0.3, hp: 0.5, Rx: 0.6, Ry: 0.06, Rz: 0.02, Rp: -0.55, Rl: 0.1, Rg: 0.1, Lx: 0.08, Ly: 0.02, Lz: -0.1, Lp: 0.9, Ll: 0.9, Lg: 1.1,
  rx: 0.16, ry: 0.2, rz: 0.56, rg: 0, lg: 1, lgx: -0.84, lgy: 0.09, lgz: -0.42 };
const FIN_PLONGEON: Cle = { bx: 0, by: 0.19, bz: 0.3, br: -1.38, bp: 0.1, sp: 0.3, sr: 0.05, hp: 0.15, Rx: 0.16, Ry: 0.2, Rz: 0.86, Rp: 0.9, Rg: 0, Lx: 0.3, Ly: 0.03, Lz: 0.72, Lp: 0.9, Lg: 0, ...deux(1, 0.32, 0.3, 0.13) };
const COUP: Cle = { by: 0.93, bx: 0.07, Lx: 0.28, Lz: -0.17 };
// la jambe armée : tenue dès le premier instant, c'est le poids du geste qui y mène
const ARME_PASSE: Cle = { ...COUP, Rx: -0.42, Ry: 0.3, Rz: 0.13, Rp: 0.6, Rl: 0.5, sp: 0.16, sl: -0.25, rx: 0.34, ry: -0.3, rz: 0.24, lx: -0.1, ly: -0.28, lz: -0.5 };
const ARME_FRAPPE: Cle = { ...COUP, by: 0.9, Rx: -0.66, Ry: 0.58, Rz: 0.2, Rp: 1.2, Rl: 0.2, bp: -0.06, bl: -0.35, br: -0.16, sp: 0.02, sl: -0.3, rx: -0.25, ry: -0.26, rz: 0.48, lx: 0.14, ly: 0.06, lz: -0.62 };
const ARME_DEGAGE: Cle = { ...ARME_FRAPPE, Rx: -0.7, Ry: 0.55, bp: -0.1, br: -0.18, sp: -0.06, rx: -0.3, ry: -0.2, rz: 0.5, lx: 0.16, ly: 0.14, lz: -0.6 };
const CLES: readonly Piste[] = [
  // passe : l'intérieur du pied, jambe courte, le pied d'appui à côté du ballon
  [[0, ARME_PASSE], [0.13, ARME_PASSE],
    [0.36, { Rx: 0.3, Ry: 0.02, Rz: 0, Rp: -0.1, Rl: 1.15, sp: 0.24, sl: 0.1, br: -0.06 }], [0.56, { ...COUP, Rx: 0.56, Ry: 0.24, Rz: -0.04, Rp: -0.2, Rl: 1, sl: 0.3, br: -0.06, rx: -0.3, ry: -0.3, rz: 0.36, lx: 0.4, ly: -0.16, lz: -0.34 }], [1, {}]],
  // frappe : grande jambe en arrière, bras opposé haut et ouvert, cou-de-pied tendu, la jambe finit à hauteur de hanche
  [[0, ARME_FRAPPE], [0.14, ARME_FRAPPE],
    [0.36, { Rx: 0.3, Ry: 0.06, Rz: 0.01, Rp: 0.68, Rl: 0.1, bl: 0.1, br: -0.24, sp: 0.3, sl: 0.1, by: 0.91 }],
    [0.58, { ...COUP, Rx: 0.78, Ry: 0.74, Rz: -0.1, Rp: 0.5, bp: -0.1, bl: 0.32, br: -0.1, sp: 0.4, sl: 0.25, Lp: 0.3, rx: -0.4, ry: -0.12, rz: 0.46, lx: 0.42, ly: -0.14, lz: -0.3 }], [0.78, { Rx: 0.42, Ry: 0.25 }], [1, {}]],
  // contrôle : la semelle vient au ballon et se retire avec lui
  [[0, {}], [0.34, { ...COUP, by: 0.91, Lx: 0.06, Rx: 0.3, Ry: 0.1, Rz: 0.03, Rl: 0.95, Rp: -0.25, sp: 0.22, ...bras(0.1, -0.2, 0.52) }], [0.66, { ...COUP, by: 0.91, Lx: 0.06, Rx: 0.2, Ry: 0.07, Rl: 0.9, sp: 0.22, ...bras(0.1, -0.24, 0.48) }], [1, {}]],
  // tacle : glissé sur la hanche gauche, jambe droite tendue au ras de l'herbe, l'autre repliée dessous, main au sol derrière
  [[0, {}], [0.14, { by: 0.66, bx: -0.14, bp: -0.16, br: -0.2, Rx: 0.5, Ry: 0.12, Rz: 0.04, Rp: -0.4, Lx: -0.12, Ly: 0.02, Lz: -0.12, Lp: 0.8, Lg: 0.7, rx: 0.2, ry: -0.1, rz: 0.55, lx: -0.2, ly: -0.3, lz: -0.5, lg: 0.2, lgx: -0.5, lgy: 0.3, lgz: -0.5 }],
    [0.36, { ...FIN_TACLE, by: 0.18 }], [1, FIN_TACLE]],
  // se relever du tacle : s'asseoir, rentrer la jambe, un genou, debout
  [[0, FIN_TACLE], [0.16, FIN_TACLE], [0.42, { bx: -0.24, by: 0.34, bp: 0.05, br: -0.24, bl: 0.1, sp: 0.5, sl: -0.1, hp: -0.2, Rx: 0.16, Ry: 0, Rz: 0.1, Rp: 0, Rl: 0.1, Rg: 0.2, Lx: -0.2, Ly: 0.02, Lz: -0.14, Lp: 1, Ll: 0.3, Lg: 0.6, rx: 0.4, ry: -0.35, rz: 0.24, lg: 1, lgx: -0.42, lgy: 0.1, lgz: -0.42 }],
    [0.68, { bx: -0.04, by: 0.66, bp: 0.3, br: -0.04, bl: 0, sp: 0.36, sl: 0, hp: -0.35, Rx: 0.16, Lx: -0.32, Ly: 0.05, Lp: 0.8, Ll: 0.1, Lg: 0.2, rx: 0.34, ry: -0.42, rz: 0.24, lg: 0, lgx: -0.3, lgy: 0.3 }], [0.84, { by: 0.88, Lx: -0.2, Ly: 0.08, Lp: 0.5 }], [1, { Lx: -0.03 }]],
  // tête : détente, buste armé puis fouetté, genoux pliés en l'air ; le canal `saut` est une part de la hauteur à prendre
  [[0, { by: 0.9, sp: -0.1 }], [0.1, { saut: 0.62, by: 0.97, sp: -0.24, hp: -0.3, Rp: 0.9, Lp: 0.9, ...bras(0.2, 0.02, 0.5) }], [0.22, { saut: 1, sp: 0.3, hp: 0.28, bp: 0.12, Rx: -0.26, Ry: 0.16, Rp: 1, Lx: -0.12, Ly: 0.1, Lp: 0.9, ...bras(-0.08, -0.08, 0.52) }],
    [0.45, { saut: 0.5, by: 0.96, Rx: -0.08, Ry: 0.06, Lx: 0.02, Ly: 0.02, Rp: 0.5, Lp: 0.5 }], [0.62, { saut: 0, by: 0.87, sp: 0.3, bp: 0.14, Ry: 0, Ly: 0, Rp: 0, Lp: 0, ...bras(0.18, -0.2, 0.46) }], [1, {}]],
  // touche : le ballon passe au-dessus de la tête, le dos s'arque, les deux mains le lancent ensemble, les deux pieds au sol
  [[0, { ...deux(1, 0.07, 2.04), Lx: 0.1, Rx: -0.12 }], [0.2, { ...deux(1, 0.07, 2.04), Lx: 0.22, Rx: -0.24, Rp: 0.35, sp: -0.2, hp: -0.1 }], [0.36, { ...deux(1, 0.03, 2.06), sp: -0.28, bp: -0.08, bx: -0.02, by: 0.95, hp: 0.05 }], [0.5, { ...deux(1, 0.16, 2.08), sp: 0.1, bp: 0.04, by: 0.95, Rp: 0.6, ...bras(0.25, 0.5, 0.16) }],
    [0.68, { ...deux(0, 0.5, 1.6), bp: 0.16, sp: 0.5, bx: 0.1, Lx: 0.22, Rx: -0.24, Rp: 0.9, ...bras(0.5, 0.05, 0.16) }], [1, { ...deux(0, 0.5, 1.2), Lx: 0.1, Rx: -0.08 }]],
  // plongeon à gauche : appui, le corps s'étire en l'air, la hanche et l'épaule touchent, le ballon est ramené contre le ventre
  [[0, { by: 0.86, ...bras(0.3, -0.2, 0.34) }], [0.13, { by: 0.74, br: -0.5, sr: -0.16, bz: -0.06, Lz: -0.2, Rz: 0.34, Ry: 0.08, rx: 0.3, ry: 0.15, rz: 0.1, lx: 0.3, ly: 0.2, lz: -0.34 }],
    [0.29, { by: 0.72, bz: 0.06, br: -1.42, sr: -0.12, sp: -0.1, hp: -0.2, Rx: -0.16, Ry: 0.66, Rz: 0.86, Rp: 1.2, Lx: 0.02, Ly: 0.34, Lz: 0.84, Lp: 1.2, rx: 0.1, ry: 0.72, rz: 0.04, lx: 0.14, ly: 0.72, lz: -0.1, rg: 0, lg: 0 }],
    [0.58, { by: 0.2, bz: 0.14, br: -1.5, sr: 0.04, sp: 0, hp: -0.1, Rx: -0.12, Ry: 0.28, Rz: 0.98, Rp: 1.1, Lx: 0.1, Ly: 0.05, Lz: 0.94, Lp: 1.1, rx: 0.24, ry: 0.56, rz: 0.06, lx: 0.24, ly: 0.52, lz: -0.06, rg: 0, lg: 0 }], [0.78, FIN_PLONGEON], [1, FIN_PLONGEON]],
  // se relever du plongeon : genoux sous le corps, puis accroupi ; le ballon, s'il l'a, reste entre les mains
  [[0, FIN_PLONGEON], [0.38, { by: 0.36, bz: 0.14, bp: 0.35, br: -0.6, sp: 0.5, sr: 0, hp: -0.25, Rx: 0.02, Ry: 0.02, Rz: 0.34, Rp: 0.7, Lx: -0.16, Ly: 0.03, Lz: 0.12, Lp: 1, ...deux(1, 0.34, 0.3, 0.14) }],
    [0.72, { by: 0.52, bz: 0, br: 0, bp: 0.42, sp: 0.5, hp: -0.4, Rx: 0.1, Ry: 0, Rz: 0.16, Rp: 0, Lx: -0.24, Ly: 0.06, Lz: -0.1, Lp: 0.9 }], [1, { by: 0.7, bp: 0.4, sp: 0.5, hp: -0.4, Rx: 0.06, Lx: -0.16, Ly: 0.05, Lp: 0.5, ...deux(1, 0.34, 0.36, 0.14) }]],
  // prise basse : accroupi derrière le ballon, les mains au sol jusqu'à la prise (T1490), puis il remonte contre la poitrine
  [[0, { by: 0.46, bp: 0.75, sp: 0.85, hp: -0.8, Rx: 0.1, Lx: -0.2, Ly: 0.05, Lp: 0.8, ...deux(1, 0.4, 0.12) }], [0.3, { by: 0.46, bp: 0.75, sp: 0.85, hp: -0.8, Rx: 0.1, Lx: -0.2, Ly: 0.05, Lp: 0.8, ...deux(1, 0.4, 0.12) }], [0.46, { by: 0.7, bp: 0.5, sp: 0.5, hp: -0.4, ...deux(1, 0.33, 0.86) }], [0.56, { ...deux(1, 0.32, 1.08) }], [0.68, { j: 1, by: 0.95, bp: 0.08, sp: 0.16, hp: -0.06, Rx: 0, Lx: 0, Ly: 0, Lp: 0, ...deux(1, 0.32, 1.13) }], [1, { j: 0, sp: 0.1, ...deux(1, 0.32, 1.15) }]],
  // prise haute : bras tendus au-dessus de la tête, sur la pointe des pieds, puis le ballon descend
  [[0, { ...deux(1, 0.3, 2.06), by: 0.98, sp: -0.1, hp: -0.35 }], [0.17, { saut: 0.1, by: 0.98, sp: -0.16, hp: -0.35, Rx: 0.16, Ry: 0.22, Rp: 0.5, Lp: 0.6, ...deux(1, 0.31, 1.52) }], [0.33, { saut: 0.06, ...deux(1, 0.32, 1.24) }], [0.62, { saut: 0, j: 1, by: 0.95, sp: 0.16, hp: -0.06, Rx: 0, Ry: 0, Rp: 0, Lp: 0, ...deux(1, 0.32, 1.17) }], [1, { j: 0, sp: 0.1, ...deux(1, 0.32, 1.15) }]],
  // dégagement au pied, ballon au sol : la frappe, buste plus en arrière, jambe plus haute
  [[0, ARME_DEGAGE], [0.14, ARME_DEGAGE],
    [0.36, { Rx: 0.28, Ry: 0.05, Rz: 0.01, Rp: 0.5, bp: -0.16, bl: 0.05, br: -0.22, sp: 0.1, by: 0.91 }], [0.6, { ...COUP, Rx: 0.7, Ry: 1.05, Rz: -0.06, Rp: 0.5, bp: -0.26, bl: 0.3, br: -0.1, sp: 0.3, sl: 0.25, Lp: 0.5, rx: -0.42, ry: -0.02, rz: 0.5, lx: 0.5, ly: 0, lz: -0.34 }], [0.8, { Rx: 0.44, Ry: 0.34 }], [1, {}]],
  // dégagement du gardien, ballon en main : il le lâche devant lui et le reprend de volée
  [[0, deux(1, 0.32, 1.15)], [0.16, { ...COUP, by: 0.92, Rx: -0.6, Ry: 0.4, Rz: 0.16, Rp: 1.1, bl: -0.2, sp: 0.1, ...deux(1, 0.4, 1.06, 0.13), rx: 0.1, ry: -0.2, rz: 0.52, lx: 0.3, ly: -0.05, lz: -0.5 }],
    [0.36, { Rx: 0.62, Ry: 0.66, Rz: 0, Rp: 0.9, bp: -0.16, bl: 0.05, sp: 0.16, ...deux(0, 0.4, 1, 0.3) }], [0.58, { ...COUP, by: 0.95, Rx: 0.6, Ry: 1.16, Rz: -0.08, Rp: 0.5, bp: -0.3, bl: 0.25, sp: 0.34, Lp: 0.6, rx: -0.36, ry: -0.04, rz: 0.52, lx: 0.44, ly: 0.04, lz: -0.36, rg: 0, lg: 0 }], [0.8, { Rx: 0.42, Ry: 0.34 }], [1, { rg: 0, lg: 0 }]],
  // joie : deux bonds bras en V, poings levés
  [[0, {}], [0.09, { by: 0.82, bp: 0.14, sp: 0.3, ...bras(-0.1, -0.44, 0.34) }], [0.2, { saut: 0.34, by: 0.98, sp: -0.14, hp: -0.25, Rx: -0.1, Ry: 0.1, Rp: 0.9, Lx: 0.06, Lp: 0.9, ...bras(0.08, 0.54, 0.34) }], [0.32, { saut: 0, by: 0.86, sp: 0.12, Rx: 0, Ry: 0, Rp: 0, Lx: 0, Lp: 0, ...bras(0.16, 0.3, 0.4) }],
    [0.4, { by: 0.84, sp: 0.2, ...bras(0.2, 0.1, 0.38) }], [0.51, { saut: 0.3, by: 0.98, sp: -0.14, hp: -0.25, Rp: 0.9, Lx: -0.14, Ly: 0.12, Lp: 0.9, ...bras(0.08, 0.54, 0.34) }], [0.63, { saut: 0, by: 0.88, Rp: 0, Lx: 0, Ly: 0, Lp: 0, ...bras(0.1, 0.44, 0.36) }], [0.84, { ...bras(0.1, 0.48, 0.36), hp: -0.2 }], [1, {}]],
  // joie : bras grands ouverts en courant ou sur place, puis le poing serré ramené
  [[0, {}], [0.14, { sp: -0.12, hp: -0.18, ...bras(0.02, 0.34, 0.54) }], [0.34, { sr: 0.16, ...bras(0.02, 0.38, 0.52) }], [0.52, { sr: -0.16, hp: -0.18, ...bras(0.02, 0.38, 0.52) }], [0.64, { sr: 0, sp: 0.1, rx: 0.34, ry: 0.36, rz: 0.24, lx: 0.1, ly: -0.1, lz: -0.5 }], [0.74, { sp: 0.3, by: 0.9, rx: 0.3, ry: -0.12, rz: 0.26, lx: 0.3, ly: -0.12, lz: -0.26 }], [0.84, { sp: 0.1, by: 0.94, rx: 0.34, ry: 0.3, rz: 0.24 }], [1, {}]],
  // dépit : les deux mains sur la tête
  [[0, {}], [0.2, { sp: -0.06, hp: -0.1, ...bras(0.06, 0.3, 0.13) }], [0.5, { sp: 0.22, hp: 0.3, by: 0.93, ...bras(0.08, 0.3, 0.13) }], [0.76, { sp: 0.26, hp: 0.36, by: 0.93, ...bras(0.1, 0.3, 0.13) }], [1, {}]],
  // dépit : plié, mains sur les genoux, la tête tombe
  [[0, {}], [0.24, { by: 0.87, bx: -0.12, bp: 0.5, sp: 0.55, hp: 0.1, Rz: 0.2, Lz: -0.2, ...deux(1, 0.2, 0.56, 0.2) }], [0.5, { hp: 0.5 }], [0.74, { by: 0.87, bx: -0.12, bp: 0.5, sp: 0.55, hp: 0.36, Rz: 0.2, Lz: -0.2, ...deux(1, 0.2, 0.56, 0.2) }], [1, deux(0, 0.2, 0.7, 0.24)]],
  // l'arbitre : sifflet à la bouche, l'autre bras montre le sens du jeu, à l'horizontale
  [[0, { j: 0 }], [0.18, { rx: 0.19, ry: 0.13, rz: 0.06, hp: -0.04, sp: 0 }], [0.52, { rx: 0.19, ry: 0.13, rz: 0.06, lx: 0.36, ly: 0.1, lz: -0.46 }], [0.8, { rx: 0.14, ry: -0.3, rz: 0.27, lx: 0.36, ly: 0.12, lz: -0.46 }], [1, { j: 0 }]],
];
// miroir : ces canaux changent de signe ; ceux-ci passent d'un côté à l'autre (droite, gauche, signe)
const SEULS = [K.bz, K.br, K.bl, K.sr, K.sl, K.hl], PAIRES = ['x', 'y', 'z', 'p', 'l', 'g'].flatMap(a => [K[`R${a}` as Canal], K[`L${a}` as Canal], a === 'z' ? -1 : 1]).concat(['x', 'y', 'z', 'g', 'gx', 'gy', 'gz'].flatMap(a => [K[`r${a}` as Canal], K[`l${a}` as Canal], a.endsWith('z') ? -1 : 1]));
/** Courbes lues par geste : N_U + 1 instants de NC canaux, reliées sans dépassement (pente nulle à un extremum). Faites au premier geste joué. */
function tracer(P0: Piste): Float32Array {
  const P = [...P0].sort((a, b) => a[0] - b[0]), T = new Float32Array((N_U + 1) * NC), fin = P.length - 1;
  for (let c = 0; c < NC; c++) {
    const nom = NOMS[c], U: number[] = [], V: number[] = [];
    // les bouts tiennent toujours : non nommé au début ou à la fin, le canal y vaut sa valeur « prêt »
    for (let k = 0; k <= fin; k++) { const v = P[k][1][nom] ?? (k === 0 || k === fin ? PRET[nom] : undefined); if (v !== undefined) { U.push(P[k][0]); V.push(v); } }
    const n = U.length, d = U.map((_, k) => (k < n - 1 ? (V[k + 1] - V[k]) / (U[k + 1] - U[k]) : 0)), m = U.map((_, k) => (k === 0 || k === n - 1 || d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k])));
    for (let g = 0, k = 0; g <= N_U; g++) {
      const u = g / N_U; while (k < n - 2 && u > U[k + 1]) k++;
      const h = U[k + 1] - U[k], x = (u - U[k]) / h, x2 = x * x, x3 = x2 * x;
      T[g * NC + c] = V[k] * (2 * x3 - 3 * x2 + 1) + V[k + 1] * (3 * x2 - 2 * x3) + h * (m[k] * (x3 - 2 * x2 + x) + m[k + 1] * (x3 - x2));
    }
  }
  return T;
}

/** Pied d'appui des coups de pied : où il doit être quand l'autre frappe (m devant la racine), temps qu'il met à se poser et avance de ce départ (s), ce que le corps peut le dépasser avant qu'il lâche et ce qu'il peut aller chercher devant (m), temps pour rendre les jambes à la foulée (s). */
const APPUI_X = 0.28, T_POSE = 0.075, DEVANT_T = 0.08, ARRIERE = -0.4, DEVANT = 0.5, T_LACHE = 0.13;
/** Avance du ballon mené, par m/s. */
const DEVANT_V = 0.035;
/** Ce qu'un virage de footballeur ajoute à l'inclinaison de la course. */
const PENCHE = 0.9;
const COUPS = (1 << GESTE.passe) | (1 << GESTE.frappe) | (1 << GESTE.controle) | (1 << GESTE.degage), AU_SOL = (1 << GESTE.tacle) | (1 << GESTE.plongeon) | (1 << GESTE.auSol), LENTS = (1 << GESTE.joie) | (1 << GESTE.depit) | (1 << GESTE.siffle);
/** Épaisseur du corps autour de chaque os couché (m) : rien de ce qui se voit ne passe sous l'herbe. */
const EPAIS = META.bones.map(n => /pelvis/.test(n) ? 0.12 : /spine|clav/.test(n) ? 0.11 : /head/.test(n) ? 0.11 : /neck|thigh|upperarm/.test(n) ? 0.07 : 0.045);

export const football: FabriqueCouche = k => {
  const { n, rest, Q, P } = k;
  // par personne : poids du geste, part « en mouvement », canaux affichés, écart à résorber et son temps, geste, piste, temps lissé, côté en miroir, pied d'appui tenu (monde), sa part, lâché, virage
  const poids = new Float32Array(n), vite = new Float32Array(n), can = new Float32Array(n * NC), manque = new Float32Array(n * NC), reste = new Float32Array(n), geste = new Uint8Array(n), piste = new Uint8Array(n), temps = new Float32Array(n),
    envers = new Uint8Array(n), tenu = new Float32Array(n * 2), part = new Float32Array(n).fill(-1), lache = new Float32Array(n), couche = new Float32Array(n);
  // place visée (vue du joueur, axes du match), 1 si elle est connue ; écart appliqué à chaque pied, au corps, à chaque main (un par membre :
  // quand le geste change de côté, l'écart de l'autre s'efface sans sauter d'un membre à l'autre)
  const vise = new Float32Array(n * 3), su = new Uint8Array(n), ecart = new Float32Array(n * 15);
  const bal = new THREE.Vector3(), d3 = new THREE.Vector3(), lance = new THREE.Vector3();
  /** L'écart `j` de la personne i rejoint `but` sans jamais sauter, et s'ajoute à `vers`. */
  const tendre = (i: number, j: number, but: THREE.Vector3, dt: number, sec: boolean, vers: THREE.Vector3 | null): void => {
    const o = i * 15 + j * 3; d3.set(but.x - ecart[o], but.y - ecart[o + 1], but.z - ecart[o + 2]);
    const l = d3.length(), max = sec ? 9 : VIF * dt; if (l > max) d3.multiplyScalar(max / l);
    ecart[o] += d3.x; ecart[o + 1] += d3.y; ecart[o + 2] += d3.z;
    if (vers) { vers.x += ecart[o]; vers.y += ecart[o + 1]; vers.z += ecart[o + 2]; }
  };
  /** De `de` vers le ballon, borné à `max`, à la part `w`. */
  const manque3 = (de: THREE.Vector3, dx: number, dz: number, max: number, w: number): THREE.Vector3 => {
    v.set(bal.x + dx, bal.y, bal.z + dz).sub(de).multiplyScalar(su[courant] ? 1 : 0);
    const l = v.length(); return v.multiplyScalar(l > max ? w * max / l : w);
  };
  let courant = 0;
  let courbes: Float32Array[] | null = null;
  const F = new Float32Array(NC), J = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]], A = [[B.clavicle_r, B.upperarm_r, B.lowerarm_r, B.hand_r], [B.clavicle_l, B.upperarm_l, B.lowerarm_l, B.hand_l]];
  const repos = parProfil(rest, R => ({ s: R[B.pelvis].y / HAUT_REF, epaules: R[B.upperarm_r].clone().add(R[B.upperarm_l]).multiplyScalar(0.5).sub(R[B.spine_03]), bout: [B.hand_r, B.hand_l].map((h, s) => R[h].clone().sub(R[A[s][2]]).setLength(0.15)) }));
  /** Part des jambes et du bassin que le geste tient. */
  const jambes = (i: number): number => sstep(0, 1, poids[i]) * can[i * NC + K.j] * (1 - sstep(0, 1, lache[i]));
  const qB = new THREE.Quaternion(), qS = new THREE.Quaternion(), qT = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qC = new THREE.Quaternion(), v = new THREE.Vector3(), cible = new THREE.Vector3(), pole = new THREE.Vector3(), c0 = new THREE.Vector3();
  const V3 = () => new THREE.Vector3(), pied0 = [V3(), V3()], genou0 = [V3(), V3()], main0 = [V3(), V3()], coude0 = [V3(), V3()];
  const enfants = (R: THREE.Vector3[], b: number): void => { const s = SUB[b]; for (let j = 0; j < s.length; j++) { const o = s[j]; if (o === b) continue; const pa = META.parent[o]; P[o].copy(v.copy(R[o]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); } };
  /** Un membre de la pose en cours vers `cible`, le milieu du côté de `pole` ; puis ses bouts suivent. */
  const plier = (R: THREE.Vector3[], M: readonly number[], a: number, suit: boolean): void => { deuxOs(P, Q, R, M[a], M[a + 1], M[a + 2], cible, pole, suit); };

  const choisir = (i: number, g: number, D: number, kk: number, avant: number): number => {
    switch (g) {
      case GESTE.passe: return PASSE; case GESTE.frappe: return FRAPPE; case GESTE.controle: return CONTROLE; case GESTE.tacle: return TACLE; case GESTE.tete: return TETE; case GESTE.touche: return TOUCHE; case GESTE.plongeon: return PLONGEON;
      case GESTE.auSol: return avant === PLONGEON || (avant !== TACLE && D < 0.7) ? RELEVE_PLONGEON : RELEVE_TACLE;
      case GESTE.capte: return kk > 0 ? CAPTE_HAUT : CAPTE_BAS;
      case GESTE.degage: return avant === CAPTE_BAS || avant === CAPTE_HAUT ? VOLEE : DEGAGE;
      case GESTE.joie: return i % 3 ? JOIE_SAUT : JOIE_AILES; case GESTE.depit: return i % 2 ? DEPIT_TETE : DEPIT_GENOUX; default: return SIFFLE;
    }
  };
  /** Les canaux du geste à l'instant u (0 à 1), dans F, côté compris. */
  const lire = (i: number, u: number, kk: number, sp: number): void => {
    const p = piste[i], x = Math.max(0, Math.min(1, u)) * N_U, a = Math.min(N_U - 1, Math.floor(x)), f = x - a, T = courbes![p], o = a * NC;
    for (let c = 0; c < NC; c++) F[c] = T[o + c] + (T[o + NC + c] - T[o + c]) * f;
    // prise : entre la basse et la haute selon la hauteur du ballon
    if (p === CAPTE_BAS || p === CAPTE_HAUT) { const G = courbes![p === CAPTE_BAS ? CAPTE_HAUT : CAPTE_BAS], m = 0.5 - 0.5 * Math.min(1, Math.abs(kk)); for (let c = 0; c < NC; c++) F[c] += (G[o + c] + (G[o + NC + c] - G[o + c]) * f - F[c]) * m; }
    // ballon mené en course : il est plus loin devant (shared/match.ts), le pied va l'y chercher
    if (p === PASSE || p === FRAPPE || p === DEGAGE || p === CONTROLE) F[K.Rx] += DEVANT_V * sp * sstep(0.12, CONTACT, u) * (1 - sstep(0.5, 1, u));
    if (p === TETE) { const h = Math.max(0.05, Math.min(0.55, 0.12 + 0.6 * kk)), bas = Math.max(0, -kk) * F[K.saut]; F[K.saut] *= h; F[K.sp] += 0.4 * bas; F[K.by] -= 0.12 * bas; }
    if (p === TACLE || p === RELEVE_TACLE) { const m = Math.min(1, Math.abs(kk) || 1); F[K.br] *= m; F[K.bl] *= m; F[K.sl] *= m; }
    // joie et dépit en marchant ou en courant : la foulée continue sous les bras
    if (p >= JOIE_SAUT && p <= DEPIT_GENOUX) { const m = 1 - vite[i]; F[K.j] *= m; if (p === DEPIT_GENOUX) { F[K.rg] *= m; F[K.lg] *= m; F[K.sp] *= 0.4 + 0.6 * m; } }
    if (!envers[i]) return;
    for (let c = 0; c < SEULS.length; c++) F[SEULS[c]] = -F[SEULS[c]];
    for (let c = 0; c < PAIRES.length; c += 3) { const r = PAIRES[c], l = PAIRES[c + 1], sg = PAIRES[c + 2], t = F[r]; F[r] = F[l] * sg; F[l] = t * sg; }
  };
  return { etat: [poids, vite, can, manque, reste, geste, piste, temps, envers, tenu, part, lache, couche, vise, su, ecart], etapes: [
    { ordre: ORDRE.FOOT, run(c) {
      const { i, q, dt, R } = c, g = q.foot ?? 0, o = i * NC;
      if (!g && (poids[i] === 0 || c.fresh)) { poids[i] = 0; geste[i] = 0; ecart.fill(0, i * 15, i * 15 + 15); return; }
      courbes ??= CLES.map(tracer);
      vite[i] = c.fresh ? sstep(0.5, 1.4, q.speed) : vite[i] + (sstep(0.5, 1.4, q.speed) - vite[i]) * c.ease(10);
      if (!g) {
        // geste fini ou coupé : ses derniers canaux s'effacent, plus lentement depuis le sol
        geste[i] = 0; poids[i] = Math.max(0, poids[i] - dt / (0.2 + 0.45 * (1 - Math.min(1, can[o + K.by])))); lache[i] = Math.min(1, lache[i] + (lache[i] > 0 ? dt / T_LACHE : 0));
      } else {
        const t = q.footT ?? 0, D = Math.max(0.05, q.footD ?? 1), kk = q.footK ?? 0, neuf = geste[i] !== g || t < temps[i] - 0.05, seul = c.fresh || poids[i] === 0;
        if (neuf) {
          su[i] = 0;
          if (c.fresh) ecart.fill(0, i * 15, i * 15 + 15);
          // le pied d'appui du geste quitté était tenu dans le monde : sa place passe dans les canaux, et s'efface avec eux
          if (!seul && part[i] > 0) {
            const a = envers[i] ? K.Rx : K.Lx, e = sstep(0, 1, part[i]), s = repos(c.pf).s * c.ex, ch = Math.cos(c.rh), sh = Math.sin(c.rh), dx = tenu[i * 2] - q.x, dz = tenu[i * 2 + 1] + q.y;
            can[o + a] += ((dx * ch - dz * sh) / s - can[o + a]) * e; can[o + a + 2] += ((dx * sh + dz * ch) / s - can[o + a + 2]) * e;
          }
          piste[i] = choisir(i, g, D, kk, seul ? -1 : piste[i]); geste[i] = g; temps[i] = t; part[i] = -1; if (seul) lache[i] = 0;
          // côté : la chute suit `footK` ; un coup de pied part de la jambe restée derrière, à l'arrêt du pied fort (une personne sur quatre est gauchère)
          const derriere = v.copy(R[B.calf_r]).sub(R[B.thigh_r]).applyQuaternion(Q[B.thigh_r]).x - c0.copy(R[B.calf_l]).sub(R[B.thigh_l]).applyQuaternion(Q[B.thigh_l]).x;
          envers[i] = AU_SOL >> g & 1 ? (kk < 0 ? 1 : 0) : COUPS >> g & 1 ? ((c.fresh || q.speed < 1 ? i % 4 === 2 : derriere > 0) ? 1 : 0) : 0;
          if (c.fresh) poids[i] = 1;
        }
        // l'horloge du match avance par pas : entre deux pas celle du rendu continue, jamais à plus d'un pas d'elle
        temps[i] = Math.max(t - 1 / 60, Math.min(t, temps[i] + dt)); const u = temps[i] / D;
        lire(i, u, kk, q.speed);
        if (neuf) { reste[i] = seul ? 0 : RACCORD; if (!seul) for (let a = 0; a < NC; a++) manque[o + a] = can[o + a] - F[a]; }
        else reste[i] = Math.max(0, reste[i] - dt);
        const m = sstep(0, 1, reste[i] / RACCORD); for (let a = 0; a < NC; a++) can[o + a] = F[a] + manque[o + a] * m;
        poids[i] = Math.min(1, poids[i] + dt / (LENTS >> g & 1 ? 0.18 : g === GESTE.touche ? 0.2 : g === GESTE.capte ? 0.13 : COUPS >> g & 1 && g !== GESTE.controle ? 0.8 * CONTACT * D : 0.15));
        // pied d'appui : il va se poser là où il sera à côté du ballon quand l'autre frappera, y reste dans le monde, et la foulée reprend quand le corps l'a dépassé
        if (COUPS >> g & 1) {
          if (part[i] < 0 && temps[i] >= Math.max(0, CONTACT * D - DEVANT_T)) {
            const s = repos(c.pf).s * c.ex, x = Math.min(DEVANT * s, APPUI_X * s + q.speed * Math.max(0, CONTACT * D - temps[i])), z = F[envers[i] ? K.Rz : K.Lz] * s, ch = Math.cos(c.rh), sh = Math.sin(c.rh);
            tenu[i * 2] = q.x + x * ch + z * sh; tenu[i * 2 + 1] = -q.y - x * sh + z * ch; part[i] = 0;
          } else if (part[i] >= 0) part[i] = Math.min(1, part[i] + dt / T_POSE);
          const dx = tenu[i * 2] - q.x, dz = tenu[i * 2 + 1] + q.y;
          if (part[i] >= 0 && (lache[i] > 0 || dx * Math.cos(c.rh) - dz * Math.sin(c.rh) < ARRIERE || (u > 0.62 && vite[i] > 0.5))) lache[i] = Math.min(1, lache[i] + dt / T_LACHE);
        } else lache[i] = Math.max(0, lache[i] - dt / RACCORD);
      }
      // les pieds appartiennent au geste : la tenue au sol de la foulée (pieds.ts) lui cède
      c.legA = Math.max(c.legA, jambes(i));
    } },
    // virage de footballeur : tout le corps se couche davantage vers l'intérieur, autour de ses pieds
    { ordre: ORDRE.VIRAGE + 0.5, run(c) { const { i, q } = c, but = q.footV ?? 0;
      if (!but && couche[i] === 0) return;
      couche[i] = c.fresh ? but : couche[i] + (but - couche[i]) * c.ease(6); if (!but && couche[i] < 0.005) couche[i] = 0;
      c.lean *= 1 + PENCHE * couche[i]; c.pitch *= 1 + couche[i]; } },
    { ordre: ORDRE.APPUI + 0.5, run(c) {
      const { i, R } = c; if (poids[i] === 0) return;
      const o = i * NC, w = sstep(0, 1, poids[i]), wj = jambes(i), G = repos(c.pf), s = G.s, x = (n: number): number => can[o + n];
      // ce que le corps montrait sans le geste : pieds et genoux depuis la racine, mains et coudes dans le repère du buste
      const C = P[B.spine_03]; qC.copy(Q[B.spine_03]).invert();
      for (let d = 0; d < 2; d++) {
        pied0[d].copy(P[J[d][2]]); genou0[d].copy(P[J[d][1]]).sub(P[J[d][0]]);
        main0[d].copy(P[A[d][3]]).sub(C).applyQuaternion(qC).sub(G.epaules); coude0[d].copy(P[A[d][2]]).sub(P[A[d][1]]).applyQuaternion(qC);
      }
      // le ballon à aller chercher : où il sera à l'instant du contact, figé ensuite
      const g = geste[i], tg = temps[i], B3 = c.q.footB;
      const pied = g === GESTE.passe || g === GESTE.frappe || g === GESTE.degage || g === GESTE.controle, mains = g === GESTE.capte || g === GESTE.plongeon, tete = g === GESTE.tete;
      const quand = g === GESTE.controle ? DEVANCE.controle * PAS : tete ? DEVANCE.tete * PAS : g === GESTE.capte ? DEVANCE.capte * PAS : CONTACT * (c.q.footD ?? 1);
      const cr = Math.cos(c.rh), sr = Math.sin(c.rh);
      let part3 = 0;
      if (B3 && (pied || mains || tete)) {
        const dive = g === GESTE.plongeon, r = Math.max(0, quand - tg);
        if (dive ? Math.hypot(B3[0], B3[1]) < 2.6 : (c.q.footT ?? 0) < quand - 0.001) {
          // au plongeon, les mains attendent le ballon là où il croisera le plan du gardien (T1490) : elles ne courent pas après un tir
          const fx = Math.cos(c.rh), fy = Math.sin(c.rh), devant = B3[0] * fx + B3[1] * fy - 0.25, ferme = B3[3] * fx + B3[4] * fy;
          const k = dive ? (ferme < -2 && devant > 0 ? Math.min(VOIT, devant / -ferme) : 0) : r;
          vise[i * 3] = B3[0] + B3[3] * k; vise[i * 3 + 1] = B3[1] + B3[4] * k;
          vise[i * 3 + 2] = Math.max(BALLE_R, B3[2] + (B3[2] <= BALLE_R + 0.02 ? 0 : B3[5] * k - 4.9 * k * k)); su[i] = 1;
        }
        part3 = dive ? sstep(0.03, 0.18, tg) * (1 - sstep(0.66, 0.75, tg)) : sstep(quand - 0.13, quand - 0.015, tg) * (1 - sstep(quand + 0.02, quand + 0.2, tg));
      }
      courant = i; bal.set((vise[i * 3] * cr + vise[i * 3 + 1] * sr) / c.ex, vise[i * 3 + 2] / c.ey, (vise[i * 3] * sr - vise[i * 3 + 1] * cr) / c.ex);
      // bassin, colonne, tête
      eul(qB, x(K.br), x(K.bl), -x(K.bp)); eul(q1, x(K.sr), x(K.sl), -x(K.sp)); qS.copy(qB).multiply(q1); eul(q1, 0, x(K.hl), -x(K.hp)); qT.copy(qS).multiply(q1);
      Q[B.pelvis].slerp(qB, wj);
      Q[B.spine_01].slerp(q1.copy(qB).slerp(qS, 0.35), w); Q[B.spine_02].slerp(q1.copy(qB).slerp(qS, 0.7), w); Q[B.spine_03].slerp(qS, w);
      Q[B.neck_01].slerp(q1.copy(qS).slerp(qT, 0.5), w); Q[B.head].slerp(qT, w);
      P[B.pelvis].lerp(v.set(x(K.bx) * s, x(K.by) * R[B.pelvis].y + x(K.saut), x(K.bz) * s + R[B.pelvis].z * 0.5), wj);
      for (let d = 0; d < 2; d++) { const sg = d ? -1 : 1, leve = 0.4 * sstep(-0.05, 0.5, x(d ? K.ly : K.ry)) * (1 - x(d ? K.lg : K.rg)); eul(q1, -sg * leve, 0, 0); q1.premultiply(qS); Q[A[d][0]].slerp(q1, w); Q[A[d][1]].slerp(qS, w); Q[A[d][2]].slerp(qS, w); Q[A[d][3]].slerp(qS, w); }
      enfants(R, B.pelvis);
      // jambes : la cheville vise sa place, jamais l'avant du pied sous l'herbe. Le pied qui va au ballon y va même quand le coureur a repris
      // ses jambes au geste (wj nul), et son écart s'efface sans sauter
      for (let d = 0; d < 2; d++) {
        const vers = pied && d === (envers[i] === 1 ? 1 : 0) ? part3 : 0, o5 = i * 15 + d * 3;
        if (wj <= 0 && vers <= 0 && Math.abs(ecart[o5]) + Math.abs(ecart[o5 + 1]) + Math.abs(ecart[o5 + 2]) < 1e-3) continue;
        const a = d ? K.Lx : K.Rx, sg = d ? -1 : 1, appui = (d === 0) === (envers[i] === 1) && part[i] >= 0 ? sstep(0, 1, part[i]) : 0;
        eul(q1, 0, -sg * x(a + 4), -x(a + 3));
        cible.set(x(a) * s, R[J[d][2]].y + x(a + 1) * s + x(K.saut), x(a + 2) * s);
        if (appui > 0) {
          const ch = Math.cos(c.rh), sh = Math.sin(c.rh), dx = tenu[i * 2] - c.q.x, dz = tenu[i * 2 + 1] + c.q.y;
          cible.x += ((dx * ch - dz * sh) / c.ex - cible.x) * appui; cible.z += ((dx * sh + dz * ch) / c.ex - cible.z) * appui; cible.y += 0.05 * Math.sin(Math.PI * appui) * vite[i];
        }
        cible.y += Math.max(0, R[J[d][3]].y - cible.y - v.copy(R[J[d][3]]).sub(R[J[d][2]]).applyQuaternion(q1).y);
        // qui entre dans un geste ou en sort pose ses pieds ailleurs : il les lève, il ne les traîne pas
        const loin = Math.min(0.5, Math.abs(cible.x - pied0[d].x) + Math.abs(cible.z - pied0[d].z));
        cible.sub(pied0[d]).multiplyScalar(wj).add(pied0[d]); cible.y += 0.6 * loin * wj * (1 - wj);
        // le pied qui joue va au ballon : la cheville un peu en arrière de lui
        lance.copy(manque3(cible, -0.08 * s, 0, PORTEE[0], vers)); lance.y = Math.min(0.3, Math.max(-0.2, lance.y)); tendre(i, d, lance, c.dt, c.fresh, cible);
        pole.set(1, 0.1, x(a + 5) * sg).applyQuaternion(qB).multiplyScalar(0.4); if (wj < 1) { genou0[d].y = 0; genou0[d].x = Math.max(genou0[d].x, 0.05); pole.multiplyScalar(wj).addScaledVector(genou0[d], 1 - wj); }
        plier(R, J[d], 0, false); Q[J[d][2]].slerp(q1, wj); Q[J[d][3]].slerp(q1, wj);
        P[J[d][3]].copy(v.copy(R[J[d][3]]).sub(R[J[d][2]]).applyQuaternion(Q[J[d][2]])).add(P[J[d][2]]);
      }
      // le corps entier suit quand le membre n'y suffit pas : le front à la tête, les épaules au plongeon et à la prise
      lance.set(0, 0, 0);
      if (tete && part3 > 0) { d3.copy(P[B.head]).y += 0.1; lance.copy(manque3(d3, 0, 0, PORTEE[1], part3)); }
      // contrôle hors de portée de la jambe : le corps fait le pas qui manque
      else if (g === GESTE.controle && su[i] && part3 > 0) { const dx = bal.x - P[B.pelvis].x, dz = bal.z - P[B.pelvis].z, l = Math.hypot(dx, dz), k = part3 * Math.min(0.4, Math.max(0, l - 0.7 * s)) / Math.max(l, 1e-6); lance.set(dx * k, 0, dz * k); }
      else if (mains && su[i] && part3 > 0) { d3.copy(P[B.upperarm_r]).add(P[B.upperarm_l]).multiplyScalar(0.5); const l = d3.distanceTo(bal); lance.copy(bal).sub(d3).multiplyScalar(part3 * Math.min(PORTEE[1], Math.max(0, l - 0.5 * s)) / Math.max(l, 1e-6)); }
      lance.y = Math.max(-0.4, Math.min(g === GESTE.plongeon ? HAUT_PLONGEON : 0.5, lance.y)); tendre(i, 2, lance, c.dt, c.fresh, null);
      lance.set(ecart[i * 15 + 6], ecart[i * 15 + 7], ecart[i * 15 + 8]);
      // bras : la main vise un point du buste, ou un point depuis la racine (ballon, herbe)
      for (let d = 0; d < 2; d++) {
        const a = d ? K.lx : K.rx, sg = d ? -1 : 1;
        cible.set(x(a) * s, x(a + 1) * s, x(a + 2) * s).sub(main0[d]).multiplyScalar(w).add(main0[d]).add(G.epaules).applyQuaternion(Q[B.spine_03]).add(C);
        const g = x(a + 3) * w; if (g > 0) cible.lerp(v.set(x(a + 4) / c.ex, x(a + 5) / c.ey, x(a + 6) / c.ex), g);
        d3.copy(cible).add(lance); tendre(i, 3 + d, manque3(d3, 0, sg * 0.1, PORTEE[2], mains ? part3 : 0), c.dt, c.fresh, cible);
        cible.y = Math.max(cible.y, 0.04 * w);
        pole.set(-0.35, -0.5, 0.75 * sg).multiplyScalar(0.3 * w).addScaledVector(coude0[d], 1 - w).applyQuaternion(Q[B.spine_03]);
        plier(R, A[d], 1, true);
      }
      for (let b = 0; b < NB; b++) P[b].add(lance);
      // rien sous l'herbe : le corps entier remonte de ce qui manque (épaisseur du corps, bout des mains et des pieds compris)
      let bas = 0;
      for (let b = 0; b < NB; b++) bas = Math.min(bas, P[b].y - Math.min(EPAIS[b], R[b].y));
      for (let d = 0; d < 2; d++) bas = Math.min(bas, v.copy(G.bout[d]).applyQuaternion(Q[A[d][3]]).y + P[A[d][3]].y - 0.01);
      if (bas < 0) for (let b = 0; b < NB; b++) P[b].y -= bas * sstep(0, 0.06, w);
    } },
    // le geste tient son propre équilibre : la racine ne penche plus
    { ordre: ORDRE.RACINE - 0.5, run(c) { if (poids[c.i] === 0) return; const w = 1 - jambes(c.i); c.lean *= w; c.pitch *= w; } },
  ] };
};
