// T651, étape 5 (docs/lieux/fayette.md) : la rue La Fayette derrière le bout est du boulevard Haussmann (`opera`). La porte est en biais deux fois :
// sa normale est celle du boulevard, la rue part à 33° de là. Découpage inverse : le carrefour entier (sol, immeubles, les quatre grands noms de T569)
// reste à `opera` ; `fayette` commence en travers de sa rue, 60 m après l'origine de son dessin, et montre le carrefour en couleurs de sommet quand
// `opera` n'est pas là. Lu dans les paquets publiés, sans navigateur.
import { writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { charger, HORS_JEU } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';

let O, F, n;
/** Seuil des hauteurs égales à la ligne : relevé sur les paquets (les deux plans rangent une bordure à une case près). */
const EGALES = 22, MESURES = [];
/** Point du jeu à `s` m après la porte et `t` m à droite de sa normale ; et l'inverse. */
const jeu = (t, s) => [F.cat.x + n[0] * s + n[1] * t, F.cat.y + n[1] * s - n[0] * t];
const local = (x, y) => { const a = x - F.cat.x, b = y - F.cat.y; return [a * n[1] - b * n[0], a * n[0] + b * n[1]]; };
/** Le sol change de paquet en travers de la rue, à LIGNE m de l'origine de son dessin (`style.repli.ligne`), passé le carrefour et ses refuges. */
const LIGNE = 60, RUE = 47.45 * Math.PI / 180, ORIGINE = [412.27, 1126.52];
/** Point du jeu à `s` m le long de la rue et `t` m à droite de son axe. */
const rue = (s, t) => [ORIGINE[0] + Math.cos(RUE) * s + Math.sin(RUE) * t, ORIGINE[1] + Math.sin(RUE) * s - Math.cos(RUE) * t];
const lot = (p, f) => p.mailles.filter(m => !m.modele && f(m.nom));
const dans = (aire, [x, y]) => aire.some(([cx, cy, hw, hh, a = 0]) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), u = (x - cx) * c + (y - cy) * s, v = (y - cy) * c - (x - cx) * s; return Math.abs(u) <= hw && Math.abs(v) <= hh; });
/** Triangles de maillages dans le repère du jeu : [[x, y, z] × 3], `d` les décale vers l'est (aucun mur de la rue n'est dans ce sens). */
function triangles(ms, d = 0) {
  const r = [];
  for (const m of ms) { const A = m.att.position.a, I = m.idx.a ?? m.idx; for (let i = 0; i < I.length; i += 3) r.push([0, 1, 2].map(j => [A[3 * I[i + j]] + d, -A[3 * I[i + j] + 2], A[3 * I[i + j] + 1]])); }
  return r;
}
const centre = t => [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3);
/** Part des triangles de `a` dont le centre est posé sur un triangle de `b` : dans son plan à 2 cm, dans sa boîte à 5 cm. */
function poses(a, b) {
  const G = new Map(), cle = (i, j) => i * 100003 + j;
  for (const t of b) {
    const u = [0, 1, 2].map(k => t[1][k] - t[0][k]), v = [0, 1, 2].map(k => t[2][k] - t[0][k]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N); if (l < 1e-9) continue;
    const e = { N: N.map(c => c / l), o: t[0], lo: [0, 1, 2].map(k => Math.min(t[0][k], t[1][k], t[2][k]) - 0.05), hi: [0, 1, 2].map(k => Math.max(t[0][k], t[1][k], t[2][k]) + 0.05) };
    for (let i = Math.floor(e.lo[0] / 2); i <= Math.floor(e.hi[0] / 2); i++) for (let j = Math.floor(e.lo[1] / 2); j <= Math.floor(e.hi[1] / 2); j++) { const k = cle(i, j); G.has(k) ? G.get(k).push(e) : G.set(k, [e]); }
  }
  let k = 0;
  for (const t of a) { const c = centre(t); k += (G.get(cle(Math.floor(c[0] / 2), Math.floor(c[1] / 2))) ?? []).some(e => c.every((q, i) => q >= e.lo[i] && q <= e.hi[i]) && Math.abs(e.N[0] * (c[0] - e.o[0]) + e.N[1] * (c[1] - e.o[1]) + e.N[2] * (c[2] - e.o[2])) < 0.02); }
  return k / a.length;
}
/** Les relevés de ce passage, écrits dans le fichier que nomme T651_MESURES (pour `docs/lieux/fayette.md`). */
afterAll(() => { if (process.env.T651_MESURES) writeFileSync(process.env.T651_MESURES, MESURES.join('\n') + '\n'); });
beforeAll(async () => { [O, F] = await Promise.all(['opera', 'fayette'].map(charger)); n = [F.cat.nx, F.cat.ny]; });

const murs = p => lot(p, q => !/^(loin|repli|porte)/.test(q)).filter(m => /^z-(mur|est|magasin)/.test(m.mat));

describe('T651 : le boulevard, côté Opéra, et la rue La Fayette', () => {
  it('chaîne : fayette est en jeu derrière opera, peletier derrière fayette (T652) ; les aires se recouvrent à la porte, même largeur des deux côtés', () => {
    const z = ZONES.find(q => q.nom === 'fayette'); expect(z, 'fayette dans ZONES').toBeTruthy();
    expect([z.parent, z.porte, z.fermeture]).toEqual(['opera', -2, 'barriere']); expect(z.proto).toBeGreaterThanOrEqual(O.cat.proto);
    expect(HORS_JEU.map(q => q.nom ?? q)).not.toContain('fayette'); expect(ZONES.find(q => q.nom === 'peletier')?.parent).toBe('fayette');
    for (const t of [-13.5, -7, 0, 7, 13.5]) {
      expect(dans(O.cat.aire, jeu(t, -0.5)), `opera ${t}`).toBe(true); expect(dans(O.cat.aire, jeu(t, 1.2)), `opera ${t}`).toBe(false);
      expect(dans(F.cat.aire, jeu(t, -2.5)), `fayette ${t}`).toBe(true); expect(dans(F.cat.aire, jeu(t, -3.6)), `fayette ${t}`).toBe(false);
    }
    // la rue part à 33° de la normale de la porte
    const biais = 90 + F.cat.aire[1][4] - Math.atan2(n[1], n[0]) * 180 / Math.PI; expect(biais).toBeGreaterThan(28); expect(biais).toBeLessThan(36);
  });
  it('au sol, chaque paquet s’arrête à la même ligne, en travers de la rue ; de part et d’autre, même hauteur et même clarté ; porte fermée, chacun a le sol de l’autre', () => {
    let egales = 0, loins = 0, replis = 0, n = 0;
    for (let t = -18; t <= 18; t += 1.5) {
      n++; expect(sol(O.paquet, ['opera-sol'], ...rue(LIGNE + 0.2, t)), `opera ${t}`).toBeNull(); expect(sol(F.paquet, ['fayette-sol'], ...rue(LIGNE - 0.2, t)), `fayette ${t}`).toBeNull();
      const ici = sol(O.paquet, ['opera-sol'], ...rue(LIGNE - 0.05, t)), la = sol(F.paquet, ['fayette-sol'], ...rue(LIGNE + 0.05, t)); expect(ici, `opera ${t}`).toBeTruthy(); expect(la, `fayette ${t}`).toBeTruthy();
      const loin = sol(O.paquet, ['loin-fayette-sol'], ...rue(LIGNE + 0.3, t)), vrai = sol(F.paquet, ['fayette-sol'], ...rue(LIGNE + 0.3, t)); expect(loin, `loin ${t}`).toBeTruthy();
      const repli = sol(F.paquet, ['repli-sol'], ...rue(LIGNE - 0.3, t), 'repli-sol'), avant = sol(O.paquet, ['opera-sol'], ...rue(LIGNE - 0.3, t)); expect(repli, `repli ${t}`).toBeTruthy();
      egales += Math.abs(ici.h - la.h) < 0.01; loins += Math.abs(loin.h - vrai.h) < 0.01; replis += Math.abs(repli.h - avant.h) < 0.01;
    }
    MESURES.push(`hauteurs égales sur ${n} : de part et d'autre ${egales}, loin ${loins}, repli ${replis}`);
    expect(replis).toBe(n); expect(egales).toBeGreaterThanOrEqual(EGALES); expect(loins).toBeGreaterThanOrEqual(EGALES);
    // la chaussée ne change pas de clarté à la ligne (7 %, comme T402) ; témoin : sans la rampe `repli.clarte`, 12 %
    const route = [-4, -2, 0, 2, 4], cl = (p, noms, s) => route.reduce((r, t) => r + [0, 0.5, 1].reduce((q, d) => q + sol(p, noms, ...rue(s + d, t)).clarte, 0) / 3, 0) / route.length;
    const ici = cl(O.paquet, ['opera-sol'], LIGNE - 1.6), la = cl(F.paquet, ['fayette-sol'], LIGNE + 0.6), fond = cl(F.paquet, ['fayette-sol'], LIGNE + 45); MESURES.push(`clarté de la chaussée : opera ${ici.toFixed(1)}, fayette à la ligne ${la.toFixed(1)}, 45 m plus loin ${fond.toFixed(1)}`);
    expect(Math.abs(la / ici - 1)).toBeLessThan(0.07);
  });
  it('découpage inverse : là où opera a une façade, fayette n’en dessine aucune ; opera garde les siennes passé la porte (témoin : sa vue de repli, elle, est posée dessus)', () => {
    const d = triangles(murs(O.paquet)).filter(t => local(...centre(t))[1] > 2), f = triangles(murs(F.paquet)), repli = triangles(lot(F.paquet, q => q === 'repli-volumes')).filter(t => local(...centre(t))[1] > 2 && centre(t)[2] > 4);
    const hauts = f.filter(t => centre(t)[2] > 4), double = poses(hauts, d), posee = poses(repli, d); MESURES.push(`façades : opera ${d.length} triangles passé la porte, fayette ${f.length} ; part de fayette posée sur opera ${double.toFixed(4)}, de sa vue de repli ${posee.toFixed(3)} (${repli.length} triangles)`);
    expect(d.length).toBeGreaterThan(1500); expect(f.length).toBeGreaterThan(1500); expect(double).toBeLessThan(0.01); expect(repli.length).toBeGreaterThan(300); expect(posee).toBeGreaterThan(0.5);
  });
  it('T710 : à droite, la façade de fayette commence où finit celle d’opera (témoin : une case de 0,5 m laissait 1,02 m de mur nu)', () => {
    // le long de la rue, les murs du front de droite de chaque côté de la couture
    const s = p => triangles(murs(p)).flat().filter(([x, y, z]) => { const a = x - ORIGINE[0], b = y - ORIGINE[1], t = a * Math.sin(RUE) - b * Math.cos(RUE); return t > 9 && t < 11 && z > 1 && z < 22; }).map(([x, y]) => (x - ORIGINE[0]) * Math.cos(RUE) + (y - ORIGINE[1]) * Math.sin(RUE)).filter(v => v > 75 && v < 90);
    const fin = Math.max(...s(O.paquet)), debut = Math.min(...s(F.paquet)); MESURES.push(`couture de droite : opera finit à ${fin.toFixed(2)}, fayette commence à ${debut.toFixed(2)}`);
    expect(debut - fin).toBeGreaterThan(-0.05); expect(debut - fin).toBeLessThan(0.35);
  });

  it('la rue vue d’opera : aucune feuille de fayette, des couleurs de sommet posées sur ses vrais murs (témoin : décalées de 10 cm, non)', () => {
    const loin = lot(O.paquet, q => q.startsWith('loin-fayette-')), siens = new Set(lot(O.paquet, q => q.startsWith('opera-')).map(m => m.mat));
    expect(loin.map(m => 'zone-opera-' + m.nom).sort()).toEqual([...F.cat.remplace].sort());
    for (const m of loin) expect(m.mat === 'vcFlat' || siens.has(m.mat), `${m.nom} : ${m.mat}`).toBe(true);
    expect(O.paquet.mats.filter(m => /fayette/.test(m.nom))).toEqual([]); expect(O.paquet.tex.filter(t => /fayette/.test(t.nom))).toEqual([]);
    const v = triangles(lot(O.paquet, q => q === 'loin-fayette-volumes')).filter(t => centre(t)[2] > 4), vrais = triangles(lot(F.paquet, q => q.startsWith('fayette-') && !/-(sol|bordures|peinture|platanes)/.test(q)));
    const p = poses(v, vrais); MESURES.push(`vue lointaine : ${v.length} triangles au-dessus de 4 m, ${p.toFixed(3)} posés sur fayette`);
    expect(v.length).toBeGreaterThan(400); expect(p).toBeGreaterThan(0.94); expect(poses(triangles(lot(O.paquet, q => q === 'loin-fayette-volumes'), 0.1).filter(t => centre(t)[2] > 4), vrais)).toBeLessThan(0.3);
  });
  it('fayette sans opera : le carrefour en couleurs de sommet et son sol, aucune feuille de façade d’opera', () => {
    const repli = lot(F.paquet, q => q.startsWith('repli-')); expect(repli.map(m => m.nom).sort()).toEqual([...F.cat.repli].sort());
    for (const m of repli) expect(['vcFlat', 'z-repli-sol', 'z-feuilles'], m.nom).toContain(m.mat);
    expect(F.paquet.tex.map(t => t.nom).filter(q => /magasin|^est|opera/.test(q))).toEqual([]);
  });
  // celle d'`opera` est à 0,55 m passé la porte (`voisin.barriere`) : à 0,95, la règle `marche-mur-invisible` du contrôle du lieu trouvait 32 cases d'arrêt à plus de 1,2 m de tout dessin
  it('une barrière de chaque côté de la porte, d’un mur à l’autre', () => {
    for (const [p, nom, s0, s1] of [[O.paquet, 'porte-fayette', 0.0, 1.3], [F.paquet, 'porte', -4.2, -2.9]]) {
      const q = triangles(lot(p, k => k === nom)).flat().map(c => local(c[0], c[1])), T = q.map(c => c[0]), S = q.map(c => c[1]); expect(q.length, nom).toBeGreaterThan(100);
      expect(Math.min(...S), nom).toBeGreaterThan(s0); expect(Math.max(...S), nom).toBeLessThan(s1); expect(Math.min(...T), nom).toBeLessThan(-13.5); expect(Math.max(...T), nom).toBeGreaterThan(13.5);
    }
  });
});
