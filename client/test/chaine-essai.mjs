// T381 : une chaîne de zones d'essai (place → royale → essai-a → essai-b → essai-c), jamais au catalogue du jeu, aux cotes du relevé T380 : `essai-b`
// a un bras oblique de 440 m et sa seconde porte, oblique, à 112 m de la première ; on y va jusqu'à 1 200 m de l'obélisque. Sert à zones-chaine.test.mjs et à la sonde du jeu.
import { deflateSync, inflateSync } from 'node:zlib';

const COMMUN = { version: 1, octetsMax: 2097152, fermeture: 'barriere', porte: -2 };
export const ESSAI_A = { nom: 'essai-a', ...COMMUN, parent: 'royale', proto: 3, x: 0, y: 662, nx: 0, ny: 1, aire: [[0, 809.25, 14.2, 150.75]], sansPlace: 40, repli: ['loin'], remplace: [] };
export const ESSAI_B = { nom: 'essai-b', ...COMMUN, parent: 'essai-a', proto: 4, x: 0, y: 960, nx: 0, ny: 1,
  aire: [[0, 984.75, 14, 27.25], [205, 1075, 227, 14.7, 14.2], [-28.8, 1042.4, 25, 10, 124.7]], repli: ['loin'], remplace: ['zone-essai-a-loin-essai-b'] };
export const ESSAI_C = { nom: 'essai-c', ...COMMUN, parent: 'essai-b', proto: 5, x: -43.03, y: 1062.95, nx: -0.56928, ny: 0.82214,
  aire: [[-83, 1120, 83, 10, 124.7], [-215, 1128, 117, 17, 37.9]], repli: ['loin'], remplace: ['zone-essai-b-loin-essai-c'] };
const ESSAIS = [ESSAI_A, ESSAI_B, ESSAI_C];
/** Le catalogue d'essai : les deux premiers lieux de la place, sans leurs enfants, puis la chaîne. `royale` va jusqu'à y = 662, place de la Madeleine
 *  comprise, comme avant que T556 en fasse un lieu : la chaîne d'essai pend à ce bout-là. */
export const avecEssais = lieux => [...lieux.filter(z => z.nom === 'royale' || z.nom === 'tuileries').map(z => (z.nom === 'royale' ? { ...z, aire: [...z.aire, ...lieux.find(q => q.nom === 'madeleine').aire] } : z)), ...ESSAIS];
/** Le trajet, de la place au fond de la troisième ; et un bout du boulevard de la deuxième. */
export const TRAJET = [[5, 120], [5, 620], [0, 645], [0, 950], [0, 1022], [-14, 1024], [-43, 1063], [-125, 1181], [-290, 1070]], BOULEVARD = [400, 1124.3];

/** Une boîte posée au sol, faces au dehors et au dedans, en triangles sans indice partagé ; `a` en degrés. */
function boite(m, x, y, hw, hh, h, a, coul) {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), p = (u, v, z) => [x + u * c - v * s, z, -(y + u * s + v * c)];
  const quad = (q, n) => { for (const k of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) { m.pos.push(...q[k]); m.nor.push(...n); m.col.push(...coul); } };
  for (const [ux, uy, wx, wy] of [[1, 0, 0, 1], [-1, 0, 0, -1], [0, 1, -1, 0], [0, -1, 1, 0]]) {
    const A = [ux * hw - wx * hw, uy * hh - wy * hh], B = [ux * hw + wx * hw, uy * hh + wy * hh];
    quad([p(...A, 0), p(...B, 0), p(...B, h), p(...A, h)], [ux * c - uy * s, 0, -(ux * s + uy * c)]);
  }
  quad([p(-hw, -hh, h), p(hw, -hh, h), p(hw, hh, h), p(-hw, hh, h)], [0, 1, 0]);
}
/** Paquet d'essai : sol, deux murs par boîte de l'aire, ses barrières et la vue lointaine de sa zone parente ; `images` textures à décoder ;
 *  `feuilles` (T736) : textures brutes, chacune avec son matériau `feuille-m<i>` tiré de `mat`, porté par la maille de même rang. */
export function paquetEssai(cat, enfants = [], mat = 'vcFlatP', images = 0, { pieces, coupes = {}, feuilles = 0 } = {}) {
  const tableaux = []; let taille = 0;
  const ajouter = a => { const o = taille; tableaux.push(Buffer.from(a.buffer)); taille += a.byteLength; return o; };
  const mailles = [], maille = (nom, f) => { const m = { pos: [], nor: [], col: [] }; f(m); const n = m.pos.length / 3;
    mailles.push({ nom, mat, att: { position: [ajouter(new Float32Array(m.pos)), 3 * n, 3], normal: [ajouter(new Float32Array(m.nor)), 3 * n, 3], color: [ajouter(new Float32Array(m.col)), 3 * n, 3] },
      idx: [ajouter(Uint32Array.from({ length: n }, (_, i) => i)), n], u32: true, tri: n / 3, ombre: 0, ordre: 0, ...coupes[nom] && { coupes: coupes[nom] } }); };
  // chacune juste derrière le bord de l'aire dont elle ferme la porte : 0,3 m au-delà de la porte, ou 3,8 m en deçà pour qui revient
  const barriere = (m, z, d = 0.3) => boite(m, z.x + z.nx * d, z.y + z.ny * d, 0.2, 12, 1.1, Math.atan2(z.ny, z.nx) * 180 / Math.PI, [0.6, 0.05, 0.04]);
  // T600 : `pieces` [nom, x, y] : le paquet d'une annexe, ces seules bornes
  if (pieces) for (const [nom, x, y] of pieces) maille(nom, m => boite(m, x, y, 12, 0.2, 1.1, 0, [0.6, 0.05, 0.04]));
  else {
  maille('sol-essai', m => { for (const [x, y, hw, hh, a = 0] of cat.aire) boite(m, x, y, hw, hh, 0.04, a, [0.3, 0.3, 0.32]); });
  maille('mur', m => { for (const [x, y, hw, hh, a = 0] of cat.aire) { const long = hw > hh, c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    for (const k of [-1, 1]) { const u = long ? 0 : k * (hw + 0.6), v = long ? k * (hh + 0.6) : 0; boite(m, x + u * c - v * s, y + u * s + v * c, long ? hw - 9 : 0.5, long ? 0.5 : hh - 9, 15, a, [0.62, 0.56, 0.45]); } } });
  if (cat.parent) { maille('porte', m => barriere(m, cat, -3.8)); maille('loin', m => boite(m, cat.x - cat.nx * 5, cat.y - cat.ny * 5, 0.5, 14, 12, Math.atan2(cat.ny, cat.nx) * 180 / Math.PI, [0.4, 0.5, 0.62])); }
  // T582 : les portes de plus d'une paire, des deux côtés
  for (const l of cat.liens ?? []) if (l.nom) maille(`porte-${l.avec}-${l.nom}`, m => barriere(m, l, -3.8));
  for (const e of enfants) for (const l of e.liens ?? []) if (l.nom && l.avec === cat.nom) maille(`porte-${e.nom}-${l.nom}`, m => barriere(m, l));
  for (const e of enfants) { maille(`porte-${e.nom}`, m => barriere(m, e)); maille(`loin-${e.nom}`, m => boite(m, e.x + e.nx * 2, e.y + e.ny * 2, 0.5, 14, 12, Math.atan2(e.ny, e.nx) * 180 / Math.PI, [0.6, 0.5, 0.4])); }
  }
  mailles.slice(0, feuilles).forEach((m, i) => { m.mat = `feuille-m${i}`; });
  const doc = { v: 2, nom: cat.nom, version: cat.version, source: 'essai', vie: { gens: [], garees: [], mobilier: [] }, tex: Array.from({ length: images }, (_, i) => ({ nom: `image${i}`, l: 4, h: 4, c: 0, o: [ajouter(new Uint8Array(16)), 16], rep: 0, aniso: 1, srgb: 1, type: 'image/png' })).concat(Array.from({ length: feuilles }, (_, i) => ({ nom: `feuille${i}`, l: 4, h: 4, c: 4, o: [ajouter(new Uint8Array(64)), 64], rep: 0, aniso: 1, srgb: 1, type: '' }))), mats: Array.from({ length: feuilles }, (_, i) => ({ nom: `feuille-m${i}`, base: mat, tex: { map: `feuille${i}` } })), sim: { aire: cat.aire, solides: [], trottoirs: [] }, mailles, inst: [] };
  let j = Buffer.from(JSON.stringify(doc)); while (j.length % 4) j = Buffer.concat([j, Buffer.from(' ')]);
  const tete = Buffer.alloc(8); tete.write('ZON1'); tete.writeUInt32LE(j.length, 4);
  const brut = Buffer.concat([tete, j, ...tableaux]), n = Buffer.alloc(4); n.writeUInt32LE(brut.length);
  return Buffer.concat([n, deflateSync(brut)]).toString('base64');
}
/** Un paquet d'essai dont le JSON est retouché. */
export const retoucher = (b64, f) => {
  const b = inflateSync(Buffer.from(b64, 'base64').subarray(4)), lj = b.readUInt32LE(4), doc = JSON.parse(b.subarray(8, 8 + lj)); f(doc);
  let j = Buffer.from(JSON.stringify(doc)); while (j.length % 4) j = Buffer.concat([j, Buffer.from(' ')]);
  const tete = Buffer.from(b.subarray(0, 8)), n = Buffer.alloc(4); tete.writeUInt32LE(j.length, 4); const brut = Buffer.concat([tete, j, b.subarray(8 + lj)]); n.writeUInt32LE(brut.length);
  return Buffer.concat([n, deflateSync(brut)]).toString('base64');
};
const POSES = [['pain', 2, -1, 0.5, 0], ['panier', 5, -1, 0.5, 30], ['pain', 6, -2, 0.5, 0]];
/** T741 : le paquet d'un métier d'essai, et celui d'une adresse qui s'en sert (ou non). */
export const metierEssai = (nom, f = () => {}) => retoucher(paquetEssai({ nom: `metier-${nom}`, version: 1, aire: [] }, [], 'vcFlatP', 2, { pieces: [['pain', 0, 0], ['panier', 0, 0]] }), d => {
  for (const m of d.mailles) { m.modele = true; m.mat = `four-${nom}`; } d.mats = [{ nom: `four-${nom}`, base: 'vcFlatP', tex: { map: 'image0', alphaMap: 'image1' } }]; f(d);
});
export const adresseEssai = (p, f = () => {}) => retoucher(paquetEssai({ nom: `essai-t-pres-${p.cle}`, version: 1, aire: [] }, [], 'vcFlatP', 0, { pieces: [['mur', p.x, p.y], ['vitre', p.x, p.y], ...p.metier ? [['salle', p.x, p.y]] : []], feuilles: 2 }), d => {
  if (p.metier) { d.mailles[2].mat = `four-${p.metier}`; d.metier = { nom: p.metier, version: 1 }; d.pieces = POSES; } f(d);
});
