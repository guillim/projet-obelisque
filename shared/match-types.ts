// Contrat du match. Mètres, secondes. Origine : point central ; z = 0 : pelouse. +x : droite de l'écran, but attaqué par le PSG
// aux DEUX périodes ; +y : touche opposée à la caméra. Cap h : 0 = +x, sens direct. Le rendu ajoute SITE puis place en (x, z, -y), rotation.y = h.
export const PAS = 1 / 60, PERIODE_S = 120, BALLE_R = 0.11, SITE = { x: 0, y: -2000 } as const;
export const TERRAIN = { demiL: 52.5, demil: 34, butDemi: 3.66, butH: 2.44, poteau: 0.06, butProf: 2, surfaceX: 16.5, surfaceDemi: 20.16,
  petiteX: 5.5, petiteDemi: 9.16, penalty: 11, rond: 9.15, arcCoin: 1, herbe: 5 } as const;
export const N_J = 22, N_CORPS = 23, ARBITRE = 22, PSG = 0, ARSENAL = 1;   // 0..10 PSG (0 gardien), 11..21 Arsenal (11 gardien), 22 arbitre
export const campDe = (i: number) => (i < 11 ? PSG : ARSENAL);
export const PHASE = { entree: 0, engagement: 1, jeu: 2, sortie: 3, touche: 4, corner: 5, renvoi: 6, but: 7, miTemps: 8, fin: 9 } as const;
export const GESTE = { aucun: 0, passe: 1, frappe: 2, controle: 3, tacle: 4, auSol: 5, tete: 6, touche: 7, plongeon: 8, capte: 9, degage: 10,
  joie: 11, depit: 12, siffle: 13 } as const;
export const EV = { frappe: 1, passe: 2, rebond: 3, poteau: 4, filet: 5, arret: 6, but: 7, tacle: 8, sortie: 9, sifflet: 10, controle: 11,
  occasion: 12, periode: 13, fin: 14 } as const;
export const ORDRE = { rien: 0, passe: 1, tir: 2, tacle: 3, degagement: 4, remise: 5 } as const;
export const EV_MAX = 16, EV_N = 4, TRAIT_MAX = 64;
export interface Balle {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  px: number; py: number; pz: number;      // pas d'avant
  effet: number;                           // rad/s autour de la verticale, sens direct
  porteur: number;                         // 0..21, -1 : libre
}
export interface Match {
  readonly x: Float32Array; readonly y: Float32Array; readonly h: Float32Array; readonly v: Float32Array;      // [N_CORPS], v en m/s
  readonly px: Float32Array; readonly py: Float32Array; readonly ph: Float32Array;                            // pas d'avant ; h interpolé au plus court
  readonly geste: Uint8Array;              // GESTE
  readonly gesteT: Float32Array;           // secondes écoulées
  readonly gesteD: Float32Array;           // durée totale
  readonly gesteK: Float32Array;           // -1..1 : côté (plongeon, tacle : + = à gauche du joueur) ou hauteur (tête, capte)
  readonly balle: Balle;
  actif: number;                           // joueur du PSG dirigé, 0..10
  vise: number;                            // receveur de la passe en cours, -1 sinon
  phase: number; phaseT: number; periode: 1 | 2; t: number;      // t : temps joué de la période, s
  minute: number;                          // 0..90
  readonly score: [number, number];        // [PSG, Arsenal]
  readonly remise: { x: number; y: number; camp: number };
  readonly tirs: [number, number]; readonly cadres: [number, number];
  readonly passes: [number, number]; readonly reussies: [number, number]; readonly possession: [number, number];   // possession en s
  readonly buts: Int8Array; readonly butsMin: Uint8Array; readonly butsCamp: Uint8Array; nButs: number;            // capacité 32 ; buteur, minute, camp crédité
  readonly ev: Float32Array; nEv: number;  // EV_MAX x (code, joueur ou -1, x, y). VIDÉ au début de chaque pas : lire après CHAQUE pas, pas par image
}
/** Trait ramené au ballon : p[0], p[1] = (0, 0) au ballon, puis les déplacements au sol en mètres. */
export interface Trait { readonly p: Float32Array; n: number; duree: number; force: number; ecran?: Ecran }   // 2 x TRAIT_MAX ; s ; 0..1 (vitesse du doigt)
/** T1490, facultatif : ce que le joueur voit. `p` : le même dessin à l'écran, depuis son départ, en hauteurs d'écran, y vers le haut ; `h` : homographie
 *  pelouse (x, y, 1) vers écran (X, Y, W), mêmes unités. Sans lui, le trait se lit sur la pelouse. */
export interface Ecran { readonly p: Float32Array; readonly h: Float64Array }
export interface Manche { x: number; y: number }   // norme <= 1 ; +x droite, +y haut de l'écran
