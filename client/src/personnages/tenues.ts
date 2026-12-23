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
// pantalon de chacun des dix profils d'aujourd'hui (tools/humans/profiles.json, `pants`) : un joueur garde le sien en changeant de corps
export const PANTALONS = teintes([0x2f3a52, 0x3b3f45, 0x1f2633, 0xd8cdb8, 0x5a4a3a, 0x20242b, 0x35507a, 0x6a2f3a, 0x4f5a45, 0x1c1d22]);
