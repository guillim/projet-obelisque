// Tenues d'été des promeneurs du paquet (T74) et des foules (T78) : teintes du haut et du bas (null : vêtement d'origine du modèle,
// les quelques tenues sombres du mélange). Une rue d'été crédible (relecture T74) : onze hauts courants, clairs ou passés, et trois
// hauts vifs (rouge, jaune, turquoise, après les NB_HAUTS premiers ; la place VIF de la liste est la leur). T371 : aucune teinte n'est proche d'une peau,
// ni elle ni les deux couleurs que motifs.ts en tire (t371-peau.test.ts) : sable, crème, kaki, ocre, saumon, camel et cuir brun se
// lisaient comme un corps nu à quelques mètres. Une teinte ajoutée ici passe par cet essai.
import * as THREE from 'three';

/** Couleurs en lumière linéaire, trois nombres par teinte ; −1 en premier : vêtement d'origine. */
export const teintes = (hex: (number | null)[]): Float32Array => { const c = new THREE.Color(), t = new Float32Array(hex.length * 3); hex.forEach((h, j) => { if (h === null) t[j * 3] = -1; else { c.setHex(h); t.set([c.r, c.g, c.b], j * 3); } }); return t; };
export const HAUTS = teintes([0xe9e6de, 0x9dbfdc, 0x2c3b68, null, 0xb3a4cc, 0x8fa98a, 0x8a3148, null, 0xd98cc8, 0x5b7fa8, 0x5f6368, 0x9fd8c0, 0xcf2030, 0xf2dc3c, 0x38b4ac]);
export const NB_HAUTS = 12, VIF = 7;
export const BAS = teintes([0xd2cfc0, null, 0x8eb0d6, 0xe4e2da, 0x7c8454, null, 0xb6babf, 0x2f3b5c, null]);
/** T371 : vêtement d'origine d'un modèle (par rang dans le paquet) trop proche d'une peau : la teinte qui le remplace partout ; −1 : il reste.
 *  f2 : haut gris-beige ; h4 : haut et pantalon bruns ; h2 et h5 : pantalon et short kaki. */
export const ORIGINE_HAUT = teintes([null, null, null, null, 0x7a5a9a, 0x2f6b52, null, null]), ORIGINE_BAS = teintes([null, null, 0x6e7a50, null, null, 0x2a3a4a, 0x5f6b78, null]);
/** Hauts des promeneurs dessinés en profils de repli, sans le paquet (0xrrggbb). */
export const HAUTS_REPLI = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xf2dc3c, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0x9fd8c0, 0x54406a, 0xe8e2d2, 0x7a8f4a, 0xb0485a];
/** Jean des joueurs dans les corps du paquet (T158) : le bas de la tenue du joueur, le même pour tous. */
export const JEAN = teintes([0x2e4268]);

// Nuit du festival (T64c) : tenues de festival du désert, sans nom ni costume d'un groupe réel — noir, néons (rose, bleu électrique,
// turquoise, citron), émeraude, menthe, bleu glacé, fourrures (lavande, rose), velours prune et bouteille, cuir pétrole. Ni blanc, ni argent,
// ni rouge : les lumières rouges de la nuit les ramènent à la couleur de la peau (T371, t371-peau.test.ts). Les mêmes places que
// HAUTS et BAS : la nuit, `habitsFestival` les recopie dans HAUTS et BAS (promeneurs : leur haut et leur bas se lisent là à chaque
// image) ; les foules, dont la tenue est retenue telle quelle, tirent la leur de leur graine (`hautFestival`, `basFestival`).
// Aucun nuanceur ni texture : des couleurs par instance, déjà écrites à chaque image. Les joueurs gardent la leur.
export const HAUTS_FESTIVAL = teintes([0xb8d8ff, 0x16161a, 0xff3fb4, 0x2f6bff, 0xd0ff70, 0xa0f0d0, 0xff7a1a, 0x8a3fd0, 0x22d0c0, 0x1a4a3a, 0x12a36a, 0x9be33a,
  0xa8b4ff, 0x5a2a6a, 0x1c3a52, 0xf890e8, 0x30c0ff]);
export const BAS_FESTIVAL = teintes([0x16161a, 0xb8d8ff, 0x5a78b8, 0xf0d418, 0x4a2a6a, 0xff3fb4, 0x2a2a3a, 0x1f6a5a, 0x1e2a50]);
const HAUTS_JOUR = HAUTS.slice(), BAS_JOUR = BAS.slice();
/** Vrai la nuit du festival (decor/nuit.ts, basculerNuit). */
export const FESTIVAL = { on: false };
export function habitsFestival(on: boolean): void { FESTIVAL.on = on; HAUTS.set(on ? HAUTS_FESTIVAL.subarray(0, HAUTS.length) : HAUTS_JOUR); BAS.set(on ? BAS_FESTIVAL : BAS_JOUR); }
/** Place (×3) du haut et du bas de festival d'une personne des foules, tirés de sa graine (motifs.ts, graineTenue). */
export const hautFestival = (g: number): number => (g % (HAUTS_FESTIVAL.length / 3)) * 3;
export const basFestival = (g: number): number => ((g >>> 7) % (BAS_FESTIVAL.length / 3)) * 3;

