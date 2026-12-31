// T398 (B774) : quelqu'un contre l'objectif, entre la caméra et le joueur, s'efface en entier : corps, cheveux, objets portés et tenus,
// dans la trame de `matFondu` (des pixels rejetés, aucune transparence). La caméra est à 2,6 m du joueur (T1120) : un passant qui coupe la visée à 1 ou
// 2 m prenait jusqu'à un cinquième de l'écran et cachait le joueur. La règle vaut pour tout le monde (promeneur, autre joueur, spectateur en
// corps complet). Son ombre reste au sol, comme celle du décor qui s'ouvre (decor/efface.ts, devant.ts) : il est toujours là, on le heurte.
// Tout ou rien : qui s'arrête au bord de la zone ne reste pas en pointillé. On y entre quand la force dépasse la moitié, on n'en sort que
// `marge` m plus loin ; la part effacée va d'un état à l'autre à vitesse bornée : ni un passant qui court ni un saut de caméra ne sautent. Aucun appel de dessin de plus : le corps entièrement effacé n'est plus dessiné.
// Jamais effacés : le joueur, qui est à moins de `contact` m de lui, et qui fait un geste à deux (câlin, prise, coup, main tendue).

/** Mètres, dans le plan. `loin` : profondeur devant la caméra où l'effacement finit et où il commence ; `cote` : écart à la visée, contre la
 *  caméra, où il est entier et où il est nul ; `ouvre` : ce que l'écart gagne par mètre de profondeur (le joueur a une largeur) ; `contre` : contre
 *  l'objectif, quel que soit l'écart ; `dos` : derrière la caméra ; `marge` : ce qu'il faut de plus pour revenir ; `geste` : ce que
 *  la distance de contact gagne pour qui fait ou subit un geste ; `dessus` : hauteur de la caméra au-dessus de sa tête (vu d'un ballon) ; `monte`, `descend` : durée du fondu (s) ; `tenu` : part effacée où ce qu'il
 *  tient à la main ou porte sur la tête disparaît. */
export const LENTILLE = { loin: [2.0, 2.6], cote: [0.3, 0.6], ouvre: 0.05, contre: [0.55, 0.95], dos: -0.35, marge: 0.3, contact: [0.95, 1.25], geste: 0.9, dessus: [1, 1.6], monte: 0.22, descend: 0.3, tenu: 0.5 } as const;

const pente = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Force de la règle (0 à 1 ; effacé à partir de 0,5) pour une personne en (x, z), la caméra en (cx, cz) et le joueur en (sx, sz) ; plan du sol du rendu ; `geste` : 1 s'il fait ou
 *  subit un geste ; `dessus` : hauteur (m) de la caméra au-dessus de sa tête ; `efface` : il l'est déjà. */
export function butLentille(cx: number, cz: number, sx: number, sz: number, x: number, z: number, geste: number, dessus: number, efface = false): number {
  let ax = sx - cx, az = sz - cz; const L = Math.sqrt(ax * ax + az * az); if (L < 0.5) return 0; ax /= L; az /= L;
  const m = efface ? LENTILLE.marge : 0, px = x - cx, pz = z - cz, s = px * ax + pz * az; if (s < LENTILLE.dos - m || s > LENTILLE.loin[1] + m) return 0;
  const e = Math.abs(px * az - pz * ax), o = LENTILLE.ouvre * Math.max(0, s), dx = x - sx, dz = z - sz;
  const devant = (1 - pente(LENTILLE.loin[0], LENTILLE.loin[1], s - m)) * (1 - pente(LENTILLE.cote[0] + o, LENTILLE.cote[1] + o, e - m)), contre = 1 - pente(LENTILLE.contre[0], LENTILLE.contre[1], Math.sqrt(px * px + pz * pz) - m);
  return Math.max(devant, contre) * pente(LENTILLE.contact[0], LENTILLE.contact[1], Math.sqrt(dx * dx + dz * dz) - LENTILLE.geste * geste) * (1 - pente(LENTILLE.dessus[0], LENTILLE.dessus[1], dessus));
}
/** Un pas de la part effacée k vers son but, dt secondes plus tard. */
export const suivreLentille = (k: number, but: number, dt: number): number => but > k ? Math.min(but, k + dt / LENTILLE.monte) : Math.max(but, k - dt / LENTILLE.descend);
