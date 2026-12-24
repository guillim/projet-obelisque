// Tenues d'été des promeneurs du paquet (T74) et des foules (T78) : teintes du haut et du bas (null : vêtement d'origine du modèle,
// les quelques tenues sombres du mélange). Une rue d'été crédible (relecture T74) : onze hauts courants, clairs ou passés, et trois
// hauts vifs (rouge, jaune, turquoise, après les NB_HAUTS premiers ; la place VIF de la liste est la leur). Les deux dernières
// teintes (lilas, gris anthracite) ne servent qu'aux foules, à la place du sable et du crème (foule.ts, PAS_PEAU).
import * as THREE from 'three';

/** Couleurs en lumière linéaire, trois nombres par teinte ; −1 en premier : vêtement d'origine. */
export const teintes = (hex: (number | null)[]): Float32Array => { const c = new THREE.Color(), t = new Float32Array(hex.length * 3); hex.forEach((h, j) => { if (h === null) t[j * 3] = -1; else { c.setHex(h); t.set([c.r, c.g, c.b], j * 3); } }); return t; };
export const HAUTS = teintes([0xe9e6de, 0x9dbfdc, 0x2c3b68, null, 0xd8c9a8, 0x8fa98a, 0x8a3148, null, 0xdba0aa, 0x5b7fa8, 0xeedfba, 0xe08a72, 0xd6483e, 0xe0ae3c, 0x38b4ac, 0xb3a4cc, 0x5f6368]);
export const NB_HAUTS = 12, VIF = 7;
export const BAS = teintes([0xd6cbb2, null, 0x8eb0d6, 0xe4e2da, 0xa6986a, null, 0xb6babf, 0x2f3b5c, null]);
/** Jean des joueurs dans les corps du paquet (T158) : le bas de la tenue du joueur, le même pour tous. */
export const JEAN = teintes([0x2e4268]);

// Nuit du festival (T64c) : tenues de festival du désert, sans nom ni costume d'un groupe réel — blanc poussiéreux, noir, néons
// (rose, bleu électrique, turquoise, citron), or, argent, fourrures (camel, rose pâle), velours prune, cuir. Les mêmes places que
// HAUTS et BAS : la nuit, `habitsFestival` les recopie dans HAUTS et BAS (promeneurs : leur haut et leur bas se lisent là à chaque
// image) ; les foules, dont la tenue est retenue telle quelle, tirent la leur de leur graine (`hautFestival`, `basFestival`).
// Aucun nuanceur ni texture : des couleurs par instance, déjà écrites à chaque image. Les joueurs gardent la leur.
export const HAUTS_FESTIVAL = teintes([0xf4f1ea, 0x16161a, 0xff3fb4, 0x2f6bff, 0xe0b030, 0xc9ced6, 0xff7a1a, 0x8a3fd0, 0x22d0c0, 0xc89a50, 0xd02a2a, 0x9be33a,
  0xf2e2c4, 0x5a2a6a, 0x3a2a1a, 0xff9ad0, 0x30c0ff]);
export const BAS_FESTIVAL = teintes([0x16161a, 0xf0ede6, 0xc9ced6, 0xd8a838, 0x6a4a30, 0xff3fb4, 0x2a2a3a, 0x5a6a3a, 0x1e2a50]);
const HAUTS_JOUR = HAUTS.slice(), BAS_JOUR = BAS.slice();
/** Vrai la nuit du festival (decor/nuit.ts, basculerNuit). */
export const FESTIVAL = { on: false };
export function habitsFestival(on: boolean): void { FESTIVAL.on = on; HAUTS.set(on ? HAUTS_FESTIVAL : HAUTS_JOUR); BAS.set(on ? BAS_FESTIVAL : BAS_JOUR); }
/** Place (×3) du haut et du bas de festival d'une personne des foules, tirés de sa graine (motifs.ts, graineTenue). */
export const hautFestival = (g: number): number => (g % (HAUTS_FESTIVAL.length / 3)) * 3;
export const basFestival = (g: number): number => ((g >>> 7) % (BAS_FESTIVAL.length / 3)) * 3;

