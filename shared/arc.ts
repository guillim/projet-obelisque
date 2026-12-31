// T1281 : escalader l'Arc de triomphe, puis sauter en parachute ; règle seule (ni rendu, ni hasard, ni allocation par pas).
// Repère du jeu (m) : x vers les Tuileries, y vers la Madeleine, hauteurs sur le dallage de la place. Cotes : `tools/lieux/commun/arc_etoile.py`,
// contrôlées sur le maillage du paquet `etoile` par client/test/arc.test.ts. Contrat, boucle et réglages : docs/domaines/jeu/arc.md.

// ------------------------------------------------------------------ le monument
/** `demiX` : dans l'axe des Champs (épaisseur) ; `demiY` : nord-sud (longueur) ; `saillie` : la corniche, le point le plus au-dehors en hauteur. */
export const ARC = { x: -2124.7, y: -3.5, demiX: 11.105, demiY: 22.41, haut: 49.54, saillie: 1.5, pile: 14.86, socleL: 3.3, socleP: 2, socleH: 5.9 } as const;
/** Replats où l'on se tient debout : piédestal d'un groupe, imposte, dessus de la corniche, terrasse. */
export const REPLATS = { socle: 5.9, imposte: 22.25, corniche: 41, terrasse: 49.54 } as const;
export interface Face { nom: string; /** normale sortante */ nx: number; ny: number; /** sens de `s` : vers la droite de qui regarde le mur */ tx: number; ty: number; /** demi-longueur ; du centre au nu du mur */ demi: number; fond: number }
/** Champs-Élysées, Grande-Armée, nord (avenue de Wagram), sud (avenue Kléber). */
export const FACES: readonly Face[] = [
  { nom: 'champs', nx: 1, ny: 0, tx: 0, ty: 1, demi: ARC.demiY, fond: ARC.demiX },
  { nom: 'armee', nx: -1, ny: 0, tx: 0, ty: -1, demi: ARC.demiY, fond: ARC.demiX },
  { nom: 'nord', nx: 0, ny: 1, tx: -1, ty: 0, demi: ARC.demiX, fond: ARC.demiY },
  { nom: 'sud', nx: 0, ny: -1, tx: 1, ty: 0, demi: ARC.demiX, fond: ARC.demiY },
];

// ------------------------------------------------------------------ la terrasse
export interface Boite { x: number; y: number; hw: number; hh: number; z: number }
/** Rectangle où l'on marche, à `ARC.haut` : jusqu'à 0,5 m du bord. */
export const TERRASSE = { x: ARC.x, y: ARC.y, hw: ARC.demiX - 0.5, hh: ARC.demiY - 0.5, z: ARC.haut } as const;
/** Le présentoir du parachute (centre, demi-cotes, hauteur) : on s'équipe à moins de `portee`. */
export const SAC = { x: ARC.x, y: ARC.y + 6, hw: 0.6, hh: 0.4, z: 1.5, portee: 2 } as const;
/** L'édicule de l'escalier ; sa porte est au nord, on descend à moins de `portee` de (`px`, `py`) et l'on ressort au sol en (`bx`, `by`). */
export const ESCALIER = { x: ARC.x, y: ARC.y - 12, hw: 1.5, hh: 2, z: 2.4, portee: 1.6, px: ARC.x, py: ARC.y - 9.4, bx: ARC.x + 15.5, by: ARC.y + 5 } as const;
/** Tout ce qui arrête un marcheur là-haut : T1283 n'y dessine aucun autre obstacle de plus de 0,3 m sans l'ajouter ici. */
export const OBSTACLES: readonly Boite[] = [SAC, ESCALIER];
