// T785, étape 3 : édifices notables de `esplanade`. Chaque essai rougit sur le paquet v3 (T785_PAQUET=<fichier> T785_VERSION=3).
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { WALKER_R } from '@shared/walker';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

const CAP = -68.6 * Math.PI / 180, C = Math.cos(CAP), S = Math.sin(CAP);
/** Repère du relevé (x vers l'ouest, u vers le dôme) vers la simulation. */
const jeu = (x, u) => [-379 + u * C + x * S, -510 + u * S - x * C];
let p, objets;
/** Distances d'un rayon, tiré dans le repère du relevé, aux maillages dont le nom commence par `debut`. */
const tirer = ([x, u, z], [dx, du, dz], loin, debut = 'esplanade-edifices') => {
  const [X, Y] = jeu(x, u), [X2, Y2] = jeu(x + dx, u + du);
  const r = new THREE.Raycaster(new THREE.Vector3(X, z, -Y), new THREE.Vector3(X2 - X, dz, -(Y2 - Y)).normalize(), 0, loin);
  return objets.filter(o => o.name.startsWith(debut)).flatMap(o => r.intersectObject(o).map(h => h.distance)).sort((a, b) => a - b);
};
const pris = (x, u) => { const [X, Y] = jeu(x, u); return p.sim.solides.some(s => staticGap(s, X, Y) < WALKER_R); };

beforeAll(async () => {
  p = (await charger('esplanade', true, process.env.T785_PAQUET && { fichier: process.env.T785_PAQUET, version: Number(process.env.T785_VERSION) })).paquet;
  objets = p.mailles.filter(m => !m.modele).map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.name = m.nom; return o; });
});

it('commissariat et terrasse plantée : un bandeau bas sur la rue Fabert, plus rien au-dessus de 2,4 m', () => {
  for (const u of [62, 68, 74, 95, 99, 103]) expect([1, 2.4, 4, 6].map(z => tirer([125, u, z], [-1, 0, 0], 60).length > 0), `u ${u}`).toEqual([true, false, false, false]);
});

it('hôtels : fenêtres et portes creusent les façades, sur les deux rues', () => {
  for (const [nom, x, s, u0, u1] of [['finlande', 131, 1, 80, 100], ['autriche', 131, 1, 169, 183], ['canada', -131, -1, 236, 256], ['strategie', -131, -1, 333, 348], ['justice', -131, -1, 353, 363]]) {
    const D = []; for (let u = u0; u <= u1; u += 0.25) for (const z of [2.6, 6, 9.4]) { const d = tirer([x, u, z], [s, 0, 0], 12)[0]; if (d !== undefined) D.push(d); }
    const mur = D.sort((a, b) => a - b)[Math.floor(D.length / 4)], creux = D.filter(d => d > mur + 0.2 && d < mur + 0.6).length;
    expect(creux / D.length, nom).toBeGreaterThan(0.08);
  }
});

// depuis T789 ces deux pavillons sont ceux de l'hôtel, vus de loin, leur mur à baie vitrée dans la façade cuite
it('postes du sud : un toit en croupe, plus étroit en montant', () => {
  const large = (x, z) => { let n = 0; for (let d = -5; d <= 5; d += 0.25) if (['volumes', 'facade'].some(m => tirer([x + d, 500, z], [0, 1, 0], 25, 'loin-invalides-' + m).length)) n++; return n; };
  for (const x of [-9.5, 9.5]) { const l = [4, 5.5, 6.5].map(z => large(x, z)); expect(l[2], `${x} : ${l}`).toBeGreaterThan(0); expect(l[0], `${x} : ${l}`).toBeGreaterThan(l[1]); expect(l[1], `${x} : ${l}`).toBeGreaterThan(l[2]); }
});

it('rue latérale de Constantine : ses deux fronts ont des fenêtres jusqu\'à l\'écran du fond', () => {
  for (const s of [-1, 1]) { const D = []; for (let x = -169.4; x <= -165; x += 0.2) { const d = tirer([x, 309.7, 6], [0, s, 0], 8, 'esplanade')[0]; if (d !== undefined) D.push(d.toFixed(2)); }
    expect(D.length, `${s}`).toBeGreaterThan(15); expect(tirer([-167.3, 309.7, 6], [0, s, 0], 8).length, `front ${s}`).toBeGreaterThan(0); }
});

it('aérogare : l\'éventail des arcades est dans le maillage toujours dessiné, il ne glisse plus quand les reliefs fins s\'aplatissent', () => {
  const D = []; for (let u = 62; u < 98; u += 0.06) D.push(tirer([-60, u, 5], [-1, 0, 0], 30)[0]);
  const vitre = Math.max(...D); expect(D.filter(d => vitre - d > 0.04 && vitre - d < 0.07).length, 'barres en avant de la vitre, à 5 m du sol').toBeGreaterThan(15);
});

it('guérite du commissariat : solide, on n\'y entre pas, et on passe autour', () => {
  expect(pris(113.6, 110.4)).toBe(true); expect(pris(116.2, 110.4)).toBe(false);
});

it('houppiers allégés : au plus 10 500 triangles pour les arbres', () => {
  expect(p.mailles.find(m => m.nom === 'esplanade-platanes').idx.length / 3).toBeLessThan(10500);
});
