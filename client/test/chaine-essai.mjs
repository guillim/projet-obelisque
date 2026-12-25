// T381 : une chaîne de zones d'essai (place → royale → essai-a → essai-b), jamais au catalogue du jeu. `essai-a` est coudée et oblique,
// `essai-b` va jusqu'à 1 260 m de l'obélisque. Sert à zones-chaine.test.mjs et à la sonde du jeu.
import { deflateSync } from 'node:zlib';

const N = [0.5, 0.8660254], R = 60;
export const ESSAI_A = { nom: 'essai-a', version: 1, octetsMax: 2097152, parent: 'royale', fermeture: 'barriere', porte: -2, proto: 3,
  x: 20, y: 661.5, nx: 0, ny: 1, aire: [[20, 730.5, 12, 72.5], [70.25, 887, 103.5, 12, R]], sansPlace: 40, repli: ['loin'], remplace: [] };
export const ESSAI_B = { nom: 'essai-b', version: 1, octetsMax: 2097152, parent: 'essai-a', fermeture: 'barriere', porte: -2, proto: 4,
  x: 122, y: 976.6, nx: N[0], ny: N[1], aire: [[196.5, 1105.6, 152, 10, R]], repli: ['loin'], remplace: [] };
/** Le trajet, de la place au fond de la chaîne. */
export const TRAJET = [[5, 120], [5, 620], [20, 645], [20, 800], [122, 976.6], [260, 1215.6]];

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
/** Paquet d'essai : sol, deux murs par boîte de l'aire, ses barrières et la vue lointaine de sa zone parente. */
export function paquetEssai(cat, enfants = [], mat = 'vcFlatP') {
  const tableaux = []; let taille = 0;
  const ajouter = a => { const o = taille; tableaux.push(Buffer.from(a.buffer)); taille += a.byteLength; return o; };
  const mailles = [], maille = (nom, f) => { const m = { pos: [], nor: [], col: [] }; f(m); const n = m.pos.length / 3;
    mailles.push({ nom, mat, att: { position: [ajouter(new Float32Array(m.pos)), 3 * n, 3], normal: [ajouter(new Float32Array(m.nor)), 3 * n, 3], color: [ajouter(new Float32Array(m.col)), 3 * n, 3] },
      idx: [ajouter(Uint32Array.from({ length: n }, (_, i) => i)), n], u32: true, tri: n / 3, ombre: 0, ordre: 0 }); };
  const barriere = (m, z) => boite(m, z.x + z.nx * 0.3, z.y + z.ny * 0.3, 0.2, 12, 1.1, Math.atan2(z.ny, z.nx) * 180 / Math.PI, [0.6, 0.05, 0.04]);
  maille('sol-essai', m => { for (const [x, y, hw, hh, a = 0] of cat.aire) boite(m, x, y, hw, hh, 0.04, a, [0.3, 0.3, 0.32]); });
  maille('mur', m => { for (const [x, y, hw, hh, a = 0] of cat.aire) { const long = hw > hh, c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    for (const k of [-1, 1]) { const u = long ? 0 : k * (hw + 0.6), v = long ? k * (hh + 0.6) : 0; boite(m, x + u * c - v * s, y + u * s + v * c, long ? hw - 9 : 0.5, long ? 0.5 : hh - 9, 15, a, [0.62, 0.56, 0.45]); } } });
  if (cat.parent) { maille('porte', m => barriere(m, cat)); maille('loin', m => boite(m, cat.x - cat.nx * 2, cat.y - cat.ny * 2, 0.5, 14, 12, Math.atan2(cat.ny, cat.nx) * 180 / Math.PI, [0.4, 0.5, 0.62])); }
  for (const e of enfants) maille(`porte-${e.nom}`, m => barriere(m, e));
  const doc = { v: 2, nom: cat.nom, version: cat.version, source: 'essai', vie: { gens: [], garees: [], mobilier: [] }, tex: [], mats: [], sim: { aire: cat.aire, solides: [], trottoirs: [] }, mailles, inst: [] };
  let j = Buffer.from(JSON.stringify(doc)); while (j.length % 4) j = Buffer.concat([j, Buffer.from(' ')]);
  const tete = Buffer.alloc(8); tete.write('ZON1'); tete.writeUInt32LE(j.length, 4);
  const brut = Buffer.concat([tete, j, ...tableaux]), n = Buffer.alloc(4); n.writeUInt32LE(brut.length);
  return Buffer.concat([n, deflateSync(brut)]).toString('base64');
}
