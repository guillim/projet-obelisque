// T666, T668 : la porte entre la rue du Havre (`havre`) et la rue d'Amsterdam (`amsterdam`), à l'est de la gare ; les deux lieux du nord sont
// dans le jeu depuis T668 (docs/lieux/havre.md, « T666 et T668 »). Vérifié ici sur les paquets et le catalogue livrés : la chaîne, ce que chacun
// remplace et replie, la vue lointaine légère (détail sur 60 m, pièces fines à portée, sol court) et les deux atlas de façades.
import { beforeAll, describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { charger, HORS_JEU } from './lieu/index.mjs';
import { defautsChaine } from './lieu/chaine.mjs';

let A, C, H;
/** Les défauts de chaîne que nomment ces deux lieux, une fois ajoutés au catalogue du jeu (`a`, `c` : leurs entrées, modifiables). */
const essai = (a, c) => defautsChaine([...ZONES.filter(z => z.nom !== a.nom && z.nom !== c.nom), a, c], () => true).filter(t => /^(amsterdam|clichy) :/.test(t));
beforeAll(async () => { [A, C, H] = await Promise.all(['amsterdam', 'clichy', 'havre'].map(charger)); });
/** [t, s] : mètres à droite de l'axe et après la porte d'`amsterdam`. */
const local = (x, y) => { const a = x - A.cat.x, b = y - A.cat.y; return [a * A.cat.ny - b * A.cat.nx, a * A.cat.nx + b * A.cat.ny]; };
/** Les triangles des maillages dont le nom répond à `re` : sommets [t, s, hauteur], uv, plus petite hauteur du triangle (2 aires / plus long côté), clef des positions. */
const triangles = (p, re) => p.mailles.filter(m => re.test(m.nom)).flatMap(m => {
  const P = m.att.position.a, U = m.att.uv?.a, I = m.idx.a ?? m.idx, r = [];
  for (let i = 0; i < I.length; i += 3) {
    const k = [I[i], I[i + 1], I[i + 2]], q = k.map(j => [P[3 * j], P[3 * j + 1], P[3 * j + 2]]), d = (a, b) => [0, 1, 2].map(n => b[n] - a[n]), u = d(q[0], q[1]), v = d(q[0], q[2]);
    const aire2 = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]), long = Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...d(q[1], q[2])));
    r.push({ nom: m.nom, p: q.map(c => [...local(c[0], -c[2]), c[1]]), uv: U && k.map(j => [U[2 * j], U[2 * j + 1]]), h: aire2 / long, clef: q.map(c => c.map(n => n.toFixed(3)).join(',')).sort().join(';') });
  }
  return r;
});
const milieu = t => (t.p[0][1] + t.p[1][1] + t.p[2][1]) / 3, uni = t => t.uv.every(c => c[0] === t.uv[0][0] && c[1] === t.uv[0][1]);
/** T668 : en deçà de `MASSE` (voisin.py), une face de volume est une pièce fine ; passé `LEGER` m, la vue lointaine n'en porte plus ; le sol lointain finit à `SOL` m. */
const MASSE = 0.9, LEGER = 60, SOL = 80, PORTEE = 120;

describe('T666 : la porte de la rue d’Amsterdam dans la chaîne du jeu', () => {
  it('amsterdam derrière havre, clichy derrière amsterdam : barrière, porte -2, direction normée', () => {
    expect(A.cat).toMatchObject({ parent: 'havre', fermeture: 'barriere', porte: -2, sansPlace: 0, x: -127, y: 1228 }); expect(C.cat).toMatchObject({ parent: 'amsterdam', fermeture: 'barriere', porte: -2 });
    expect(Math.abs(Math.hypot(A.cat.nx, A.cat.ny) - 1)).toBeLessThan(1e-4); expect(ZONES.map(z => z.nom)).toContain('havre');
  });
  it('la chaîne tient les règles des aires avec l’aire livrée de havre (témoins : porte reculée de 3 m dans la rue de havre ; aire de l’enfant commencée à la porte)', () => {
    expect(essai(A.cat, C.cat)).toEqual([]);
    expect(essai({ ...A.cat, x: A.cat.x - A.cat.nx * 3, y: A.cat.y - A.cat.ny * 3 }, C.cat).length).toBeGreaterThan(0);
    const q = A.cat.aire[0], r = q[4] * Math.PI / 180, plusTard = [q[0] - Math.sin(r) * 1.5, q[1] + Math.cos(r) * 1.5, q[2], q[3] - 1.5, q[4]];
    expect(essai({ ...A.cat, aire: [plusTard, ...A.cat.aire.slice(1)] }, C.cat).length).toBeGreaterThan(0);
  });
  it('T668 : les deux lieux sont dans le jeu ; amsterdam remplace toute la vue lointaine que havre en montre, et replie tout ce qu’il montre de havre (témoin : un nom de plus manque)', () => {
    for (const k of [A, C]) { expect(ZONES.map(z => z.nom)).toContain(k.cat.nom); expect(HORS_JEU.map(z => z.nom)).not.toContain(k.cat.nom); }
    expect(defautsChaine(ZONES, () => true).filter(t => /^(amsterdam|clichy|havre) :/.test(t))).toEqual([]);
    const noms = (p, re) => p.mailles.filter(m => re.test(m.nom)).map(m => m.nom).sort();
    expect([...A.cat.remplace].sort()).toEqual(noms(H.paquet, /^loin-amsterdam-/).map(n => 'zone-havre-' + n)); expect([...A.cat.repli].sort()).toEqual(noms(A.paquet, /^repli-/));
    expect(A.cat.remplace.length).toBeGreaterThan(3); expect(noms(H.paquet, /^loin-amsterdam-|^porte-amsterdam$/)).not.toEqual(noms(H.paquet, /^loin-amsterdam-/));
  });
  it('T668 : vue lointaine légère : passé 60 m ni balcon ni corniche, les pièces fines d’avant ont une portée, le sol lointain finit à 80 m et la chaussée unie va au bout (témoins : avant 60 m, des pièces fines ; le dessous uni passe 400 m)', () => {
    const fin = triangles(H.paquet, /^loin-amsterdam-fin$/), gros = triangles(H.paquet, /^loin-amsterdam-volumes$/);
    expect(fin.length).toBeGreaterThan(0); expect(gros.length).toBeGreaterThan(0);
    // les volumes sont retaillés en blocs après le tri : il y reste des éclats de grandes faces, dix fois moins que de pièces fines
    expect(fin.filter(t => t.h >= MASSE + 1e-3)).toEqual([]); expect(gros.filter(t => t.h < MASSE - 1e-3).length).toBeLessThan(fin.length / 10);
    expect(fin.filter(t => milieu(t) > LEGER).length).toBe(0); expect(fin.filter(t => milieu(t) > LEGER / 2 && milieu(t) <= LEGER).length).toBeGreaterThan(0); expect(gros.filter(t => milieu(t) > LEGER).length).toBeGreaterThan(0);
    for (const m of H.paquet.mailles) if (/^loin-amsterdam-/.test(m.nom)) expect(m.portee ?? 0, m.nom).toBe(m.nom === 'loin-amsterdam-fin' ? PORTEE : 0);
    // le dessus : les pans à plat d'au moins 1 m (les bordures de pierre, prises entières par leur centre, filent jusqu'à 136 m en un liseré)
    const sol = triangles(H.paquet, /^loin-amsterdam-sol$/), dessus = sol.filter(t => t.h >= 1 && t.p.every(c => c[2] > -0.1 && c[2] === t.p[0][2])), dessous = sol.filter(t => t.p.every(c => c[2] < -0.1));
    expect(Math.max(...dessus.flatMap(t => t.p.map(c => c[1])))).toBeLessThanOrEqual(SOL + 0.01); expect(Math.max(...dessus.flatMap(t => t.p.map(c => c[1])))).toBeGreaterThan(SOL - 1);
    expect(dessous.length).toBe(2); expect(Math.max(...dessous.flatMap(t => t.p.map(c => c[1])))).toBeGreaterThan(400);
  });
  it('T668 : deux atlas de façades : un mur de la vue lointaine garde les coordonnées du voisin, ou lit un pan uni de l’atlas d’ici ; des deux côtés (témoins : les murs propres d’amsterdam et le repli de clichy, qui a le même atlas, n’ont aucun pan uni)', () => {
    // la vue de retour reprend aussi des modèles de havre (`du-voisin-*`), rangés dans leur propre repère : seuls les murs cuits se retrouvent sommet pour sommet
    for (const [ici, re, la, source, tous] of [[H, /^loin-amsterdam-mur/, A, /^amsterdam-murs-/, true], [A, /^repli-mur/, H, /^havre-murs-|^repli-mur/, false]]) {
      const vue = triangles(ici.paquet, re), origine = new Map(triangles(la.paquet, source).map(t => [t.clef, t])), unis = vue.filter(uni);
      expect(unis.length, String(re)).toBeGreaterThan(0); expect(unis.length, String(re)).toBeLessThan(vue.length / 2);
      // T1340 : le pied éclaboussé d'`amsterdam` (27,1 à 28,4 m de l'atlas) est la copie de ses refends (38,9 à 40,2 m), que `havre`, pas rebâti, lit encore : 11,8 m plus haut, le même dessin
      const lit = t => t.uv.map(([u, v]) => `${u.toFixed(5)},${(v > 27.05 / 46 && v < 28.45 / 46 ? v + 0.25647 : v).toFixed(4)}`).sort().join(';');
      let memes = 0, perdus = 0;
      for (const t of vue) { const o = origine.get(t.clef); if (!o) perdus++; else if (!uni(t)) { expect(lit(t), t.nom).toBe(lit(o)); memes++; } }
      if (tous) expect(perdus, String(re)).toBe(0); expect(memes, String(re)).toBeGreaterThan(vue.length / 2);
    }
    // T1343 : `clichy` est sali aussi, avec le même atlas : aux deux portes, chaque mur copié lit exactement le point du vrai, sans décalage (332 et 315 triangles) ; le pied éclaboussé est des deux côtés (témoin : lu dans les refends, non)
    const exact = (t, d = 0) => t.uv.map(([u, v]) => `${u.toFixed(5)},${(d && v > 27.05 / 46 && v < 28.45 / 46 ? v + d : v).toFixed(4)}`).sort().join(';');
    for (const [ici, re, la, source] of [[C, /^repli-mur/, A, /^amsterdam-murs-/], [A, /^loin-clichy-mur/, C, /^clichy-murs/]]) {
      const origine = new Map(triangles(la.paquet, source).map(t => [t.clef, t])), paires = triangles(ici.paquet, re).filter(t => origine.has(t.clef)).map(t => [t, origine.get(t.clef)]);
      expect(paires.length, String(re)).toBeGreaterThan(300);
      expect(paires.filter(([t, o]) => exact(t) !== exact(o)), String(re)).toEqual([]); expect(paires.filter(([t, o]) => exact(t) !== exact(o, 0.25647)).length, String(re)).toBeGreaterThan(0);
    }
    expect(triangles(A.paquet, /^amsterdam-murs-/).filter(uni)).toEqual([]); expect(triangles(C.paquet, /^repli-mur/).filter(uni)).toEqual([]); expect(triangles(C.paquet, /^repli-mur/).length).toBeGreaterThan(0);
  });
});
