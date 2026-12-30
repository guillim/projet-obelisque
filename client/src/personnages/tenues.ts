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
export const JEAN = teintes([0x47566f]);
/** Le même, peint sur le corps (T1161) : la texture du jean le bleuit et l'éclaircit ; corrigé pour rendre à l'écran la couleur du pantalon de tissu. */
export const JEAN_PEINT = [JEAN[0] * 0.82, JEAN[1] * 0.67, JEAN[2] * 0.54];

// Nuit du festival (T64c) : tenues de festival du désert, sans nom ni costume d'un groupe réel. T393 : une foule de nuit est d'abord
// sombre et froide (noir, marine, cuir pétrole, velours prune et bouteille, jean) ; quatre hauts sur dix-sept et un bas sur neuf sont vifs,
// et les motifs (motifs.ts) tirent des hauts sombres des raies et des manches claires : la couleur est un accent, sur une part du corps
// et une part des gens, et non plus un aplat de la tête aux pieds sur chacun. Ni blanc, ni argent, ni rouge : les lumières de la nuit les
// ramènent à la couleur de la peau (T371, t371-peau.test.ts). Les mêmes places que HAUTS et BAS : la nuit, `habitsFestival` les recopie
// dans HAUTS et BAS (promeneurs : leur haut et leur bas se lisent là à chaque image) ; les foules, dont la tenue est retenue telle
// quelle, tirent la leur de leur graine (`hautMonde`, `basMonde`). Aucun nuanceur ni texture : des couleurs par instance, déjà
// écrites à chaque image. Les joueurs gardent la leur.
export const HAUTS_FESTIVAL = teintes([0x3a55a0, 0x12161f, 0xa02c9c, 0x2a5a7e, 0x5a44a0, 0x2a7a78, 0x4a5a8a, 0x7a3a90, 0x2a6a54, 0x22d0c0, 0x3a4258, 0x3c3c8c,
  0x2f6bff, 0x1a2236, 0x30709a, 0x484a78, 0x9be33a]);
export const BAS_FESTIVAL = teintes([0x12161f, 0x34497c, 0x56719e, 0x26366a, 0x4a3070, 0x8e2a8e, 0x30344a, 0x24605a, 0x2a3040]);
/** T393 : l'hiver du monde de Noël, mêmes places : manteaux et gros pulls en couleurs pleines, bas sombres. */
export const HAUTS_HIVER = teintes([0x2c3b68, 0x8a3148, 0x2f6b52, 0xe9e6de, 0x23262e, 0x5b7fa8, 0x5a2a5c, 0x1f5a66, 0x5f6368, 0xb01e2a, 0xc4d2e2, 0x4d7a66,
  0xcf2030, 0x38a0a8, 0x7a5a9a, 0x1b3a5a, 0x9fb4cc]);
export const BAS_HIVER = teintes([0x2f3b5c, 0x23262e, 0x3f4c66, 0x2a2f3a, 0x3a2a48, 0x1f3a3e, 0x4a5364, 0x1e2536, 0x6b7a94]);
const HAUTS_JOUR = HAUTS.slice(), BAS_JOUR = BAS.slice();
/** Vrai la nuit du festival (decor/nuit.ts, basculerNuit). */
export const FESTIVAL = { on: false };
/** Garde-robe du monde du moment, hors du jour : la nuit du festival, ou l'hiver du monde de Noël (T393). */
export const MONDE = { on: false, hauts: HAUTS_FESTIVAL, bas: BAS_FESTIVAL };
function habits(on: boolean, h: Float32Array, b: Float32Array): void { MONDE.on = on; MONDE.hauts = h; MONDE.bas = b; HAUTS.set(on ? h.subarray(0, HAUTS.length) : HAUTS_JOUR); BAS.set(on ? b : BAS_JOUR); }
export function habitsFestival(on: boolean): void { FESTIVAL.on = on; habits(on, HAUTS_FESTIVAL, BAS_FESTIVAL); }
export const habitsHiver = (on: boolean): void => habits(on, HAUTS_HIVER, BAS_HIVER);
/** Place (×3) du haut et du bas d'une personne des foules dans la garde-robe du monde, tirés de sa graine (motifs.ts, graineTenue). */
export const hautMonde = (g: number): number => (g % (MONDE.hauts.length / 3)) * 3;
export const basMonde = (g: number): number => ((g >>> 7) % (MONDE.bas.length / 3)) * 3;
