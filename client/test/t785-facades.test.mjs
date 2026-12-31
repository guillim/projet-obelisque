// T785, étape 2 : façades d'`esplanade` (baies de l'aérogare, pavillon du quai, ministère, rez-de-chaussée des rues Fabert et de Constantine).
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { charger } from './lieu/index.mjs';

const CAP = -68.6 * Math.PI / 180, C = Math.cos(CAP), S = Math.sin(CAP);
/** Repère du relevé (x vers l'ouest, u vers le dôme) vers la simulation. */
const jeu = (x, u) => [-379 + u * C + x * S, -510 + u * S - x * C];
let p, objets;
/** Ce qu'un rayon tiré dans le repère du relevé rencontre : [nom, distance], du plus près au plus loin. */
const tirer = ([x, u, z], [dx, du, dz], loin) => {
  const [X, Y] = jeu(x, u), [X2, Y2] = jeu(x + dx, u + du);
  const r = new THREE.Raycaster(new THREE.Vector3(X, z, -Y), new THREE.Vector3(X2 - X, dz, -(Y2 - Y)).normalize(), 0, loin);
  return objets.flatMap(o => r.intersectObject(o).map(h => [o.name, h.distance])).sort((a, b) => a[1] - b[1]);
};
beforeAll(async () => {
  p = (await charger('esplanade', true, process.env.T785_PAQUET && { fichier: process.env.T785_PAQUET, version: Number(process.env.T785_VERSION) })).paquet;
  objets = p.mailles.filter(m => /murs|pierre|edifices/.test(m.nom)).map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.name = m.nom; return o; });
});


/** Distance du premier mur touché sur l'abscisse u, à la hauteur z, en partant de x vers `sens`. */
const mur = (x, u, z, sens) => tirer([x, u, z], [sens, 0, 0], 45)[0]?.[1] ?? null;
/** Suites de points voisins en creux : [début, largeur, profondeur]. `plan(u)` est la distance du nu de la façade. */
const creux = (us, d, plan, pas) => {
  const suites = [];
  us.forEach((u, i) => { const r = d[i] === null ? 0 : d[i] - plan(i); if (r < 0.25 || r > 0.6) return; const s = suites.at(-1); if (s && u - s[0] - s[1] < pas * 0.5) { s[1] += pas; s[2] = Math.max(s[2], r); } else suites.push([u, pas, r]); });
  return suites;
};
const serie = (a, b, pas) => Array.from({ length: Math.round((b - a) / pas) }, (_, i) => a + i * pas);

it('aérogare : onze arcades au pas régulier entre deux portails, en creux de 0,3 à 0,45 m, et un cintre plein au-dessus', () => {
  const us = serie(52, 107, 0.1), nu = 36.98, bas = creux(us, us.map(u => mur(-50, u, 2.5, -1)), () => nu, 0.1), haut = creux(us, us.map(u => mur(-50, u, 6.9, -1)), () => nu, 0.1);
  expect(bas.length).toBe(11);
  for (const [, l, r] of bas) { expect(l).toBeGreaterThan(2.8); expect(l).toBeLessThan(3.8); expect(r).toBeGreaterThan(0.3); expect(r).toBeLessThan(0.45); }
  const pas = bas.slice(1).map(([u], i) => u - bas[i][0]); expect(Math.max(...pas) - Math.min(...pas)).toBeLessThan(0.35);
  for (const [u, l] of haut) expect(l, `cintre ${u}`).toBeLessThan(bas[0][1]);
});

it('pavillon du quai et ministère : des fenêtres en creux, à travées régulières', () => {
  for (const [nom, a, b, z, n] of [['pavillon', 3, 33, 2.2, 8], ['ministère', 135, 183, 2.5, 11]]) {
    const us = serie(a, b, 0.1), d = us.map(u => mur(-125, u, z, -1)), nu = i => Math.min(...d.slice(Math.max(0, i - 25), i + 26).filter(v => v !== null)) + 0.1, t = creux(us, d, nu, 0.1);
    expect(t.length, nom).toBeGreaterThanOrEqual(n);
    for (const [u, l] of t) expect(l, `${nom} ${u}`).toBeLessThan(2.2);
  }
});

it('rues Fabert et de Constantine : au rez-de-chaussée, fenêtres et portes en creux de 0,30 à 0,45 m, plus de longue baie', () => {
  for (const [nom, x, sens] of [['Fabert', 122, 1], ['Constantine', -122, -1]]) {
    const us = serie(260, 485, 0.1), bas = us.map(u => mur(x, u, 1.8, sens)), etage = us.map(u => mur(x, u, 6.5, sens)), t = creux(us, bas, i => etage[i] ?? 1e3, 0.1);
    expect(t.length, nom).toBeGreaterThan(40);
    for (const [u, l, r] of t) { expect(l, `${nom} ${u}`).toBeLessThan(2.9); expect(r, `${nom} ${u}`).toBeGreaterThan(0.3); expect(r, `${nom} ${u}`).toBeLessThan(0.46); }
    // étape 3 : entre 333 et 364 côté Constantine, les portes des deux édifices notables ont des vantaux en relief, leur creux se lit en morceaux
    const notable = u => nom === 'Constantine' && u > 333 && u < 364;
    const portes = t.filter(([u, l]) => (l > 1.7 || notable(u)) && mur(x, u + l / 2, 0.3, sens) - mur(x, u - 0.7, 0.3, sens) > 0.3); expect(portes.length, `portes ${nom}`).toBeGreaterThan(5);
  }
});
