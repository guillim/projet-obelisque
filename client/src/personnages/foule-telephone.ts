// Téléphones de la foule d'ambiance (T241, B312 et B120) : une petite part des gens debout regarde son téléphone, quelques-uns lèvent
// de temps en temps le bras pour un selfie. Seulement des gens vraiment seuls : jamais un marcheur, jamais quelqu'un d'un groupe. Ici : qui, quand, et les boîtiers à dessiner.
// Le corps de foule lit des boucles cuites avec les gestes mêmes du personnage complet (telephone.ts, selfie.ts, cuits par rendu.ts),
// et celui-ci reçoit Pose.tel ou Pose.selfie : la pose est la même des deux côtés de la bascule. Le boîtier suit la main du corps
// dessiné et reste en main tant que la personne est là : il n'apparaît ni ne disparaît. Qui sort de la foule (coup, câlin, voiture) le range
// en RANGE s (concert.ts, sortir) et ne le reprend qu'une fois revenu et hors de l'image. Aucun import de rendu.

/** Rangs de boucle dans la texture des os de la foule, après POSE_PAS + 1 : téléphone regardé (appui gauche, appui droit), selfie tenu, bras qui
 *  monte (jouée à l'envers quand il redescend : on ne change pas de corps à ce moment-là) ; images cuites de chacune. Un selfie se prend en appui gauche. */
export const TEL_BOUCLES = 14, TEL_F = [24, 24, 12, 10], TEL_SELFIE = 2, TEL_LEVE = 3;
/** Part des gens seuls (une quinzaine) qui a un téléphone en main, et part de ceux-là qui fait des selfies ; SEUL : personne à moins de SEUL m (dans un
 *  groupe, le voisin est à 1,35 m au plus ; le plus proche de quelqu'un de seul, à 3,4 m). */
const PART = 0.5, PART_SELFIE = 0.3, SEUL = 2.5;
/** Selfie : une fois par CYCLE s, bras levé pendant TENU s ; PASSAGE : durée (s) du bras qui monte ou descend (vitesse du poids de selfie.ts). */
const CYCLE = 31, TENU = 8;
export const PASSAGE = 1 / 1.8;
/** Le boîtier (15,5 cm) rapetisse de PETIT[0] à PETIT[1] m de la caméra : moins de trois pixels de haut à la fin. */
const PETIT = [24, 32];
/** Rangement (s) : le boîtier rapetisse dans la main de qui sort de la foule pendant que son bras redescend. */
export const RANGE = 0.3;
/** Taille du boîtier a secondes après la sortie. */
export const rangement = (a: number): number => { const u = Math.max(0, Math.min(1, 1 - a / RANGE)); return u * u * (3 - 2 * u); };

const tirage = (i: number, k: number) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

export interface TelFoule {
  /** 0 rien, 1 regarde son téléphone en appui gauche, 2 en appui droit, 3 (appui gauche) le regarde et fait des selfies */
  role: Uint8Array;
  /** le bras est levé (ou monte) à l'instant t */ leve(i: number, t: number): boolean;
  /** le bras monte ou descend à l'instant t : on ne change pas de corps au milieu */ passe(i: number, t: number): boolean;
  /** temps écoulé (s) depuis que le bras a commencé à monter ou à descendre ; hors de ces passages, 0 */ depuis(i: number, t: number): number;
  /** boucle du corps de foule à l'instant t, et endroit de cette boucle (ph : celui de l'attente) */
  boucle(i: number, t: number): number; phase(i: number, t: number, ph: number): number;
}
/** n personnes à leur place (hx, hy) ; libre(i) : quelqu'un de la foule d'ambiance debout, qui ne marche ni ne discute. */
export function telephonesFoule(n: number, hx: ArrayLike<number>, hy: ArrayLike<number>, libre: (i: number) => boolean): TelFoule {
  const role = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!libre(i) || tirage(i, 11) >= PART) continue;
    let seul = true; for (let j = 0; j < n && seul; j++) if (j !== i && Math.hypot(hx[j] - hx[i], hy[j] - hy[i]) < SEUL) seul = false;
    if (seul) role[i] = tirage(i, 13) < PART_SELFIE ? 3 : tirage(i, 12) < 0.5 ? 1 : 2;
  }
  // temps écoulé (s) depuis que le bras a commencé à monter
  const age = (i: number, t: number) => { const u = t / CYCLE + tirage(i, 14); return (u - Math.floor(u)) * CYCLE; };
  const depuis = (i: number, t: number) => { if (role[i] !== 3) return 0; const a = age(i, t); return a < PASSAGE ? a : a >= TENU && a < TENU + PASSAGE ? a - TENU : 0; };
  return {
    role, depuis,
    leve: (i, t) => role[i] === 3 && age(i, t) < TENU,
    passe: (i, t) => depuis(i, t) > 0,
    boucle(i, t) {
      if (role[i] !== 3) return TEL_BOUCLES + role[i] - 1;
      const a = age(i, t); return TEL_BOUCLES + (a < PASSAGE ? TEL_LEVE : a < TENU ? TEL_SELFIE : a < TENU + PASSAGE ? TEL_LEVE : 0);
    },
    phase(i, t, ph) { if (role[i] !== 3) return ph; const a = age(i, t); return a < PASSAGE ? a / PASSAGE : a >= TENU && a < TENU + PASSAGE ? 1 - (a - TENU) / PASSAGE : ph; },
  };
}

/** Boîtiers de l'image, écrits par concert.ts, dessinés par crepes.ts avec ceux des promeneurs (même maillage : aucun appel de dessin de plus) :
 *  7 nombres chacun, point tenu, yeux (monde du rendu), taille (0 à 1), la personne pour la teinte de la coque, et la place du rendu dont il
 *  suit la main à l'image même (quelqu'un qui vient de sortir de la foule et bouge ; -1 : au point tenu). */
export const BOITIERS_MAX = 16;
export const boitiers = { n: 0, v: new Float32Array(BOITIERS_MAX * 7), k: new Uint16Array(BOITIERS_MAX), place: new Int16Array(BOITIERS_MAX) };
/** Taille du boîtier à la distance d (m) de la caméra. */
export const tailleBoitier = (d: number): number => { const u = Math.max(0, Math.min(1, (PETIT[1] - d) / (PETIT[1] - PETIT[0]))); return u * u * (3 - 2 * u); };
