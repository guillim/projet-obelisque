// T785, étape 5 : devantures de `esplanade`, ordinaires en v6, dessinées à leur numéro en v7 (bannes de 0,6 m). Chaque essai rougissait sur le paquet v5 (T785_PAQUET=<fichier> T785_VERSION=5).
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WALKER_R } from '@shared/walker';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

const CAP = -68.6 * Math.PI / 180, C = Math.cos(CAP), S = Math.sin(CAP);
/** Du repère du relevé (x vers la rue Fabert, u vers le dôme) à celui du jeu. */
const jeu = (x, u) => [-379 + u * C + x * S, -510 + u * S - x * C];
/** Commerce : [milieu, longueur], le nu de la façade en x 135,4. */
const COMMERCES = { 'Le Nusa': [369.9, 9], Sandwicherie: [424.5, 3.4] }, NU = 135.4;
let p, tout, loin, verre;

beforeAll(async () => {
  p = (await charger('esplanade', true, process.env.T785_PAQUET && { fichier: process.env.T785_PAQUET, version: Number(process.env.T785_VERSION) })).paquet;
  const de = m => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'color']) if (m.att[k]) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].n ?? 3)); g.setIndex([...m.idx]); return Object.assign(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), { name: m.nom, portee: m.portee ?? 0 }); };
  const pleins = p.mailles.filter(m => m.att.position && !m.modele).map(de);
  verre = pleins.filter(m => m.name === 'esplanade-boutiques-verre'); tout = pleins.filter(m => !verre.includes(m)); loin = tout.filter(m => !m.portee || m.portee > 150);
});

/** Premier maillage touché depuis (x, u, z) en allant de `d` (x, u, z), et sa distance. */
function vise(mailles, [x, u, z], [dx, du, dz], portee = 8) {
  const [X, Y] = jeu(x, u), [A, B] = jeu(x + dx, u + du), r = new THREE.Raycaster(new THREE.Vector3(X, z, -Y), new THREE.Vector3(A - X, dz, Y - B).normalize(), 0, portee);
  return r.intersectObjects(mailles)[0];
}

describe.each(Object.entries(COMMERCES))('%s', (_, [u, l]) => {
  const glaces = [-0.32, 0.32].map(k => u + k * l);

  it('la vitrine est un creux derrière sa glace, à hauteur d’œil', () => {
    for (const v of glaces) {
      expect(vise(verre, [NU - 3, v, 1.6], [1, 0, 0])?.distance, `glace en ${v}`).toBeCloseTo(3, 0);
      const h = vise(tout, [NU - 3, v, 1.6], [1, 0, 0]); expect(h.object.name).toMatch(/^esplanade-boutiques-/); expect(h.distance).toBeGreaterThan(3.1);
    }
  });

  it('une banne rouge abrite le trottoir, plus haut qu’une tête, et pas la maison d’à côté', () => {
    const dessus = v => vise(tout, [NU - 0.5, v, 1.9], [0, 0, 1], 2.5), h = dessus(u); expect(h, 'banne').toBeTruthy(); expect(h.distance).toBeGreaterThan(0.5);
    const c = h.object.geometry.attributes.color, [r, g, b] = [c.getX(h.face.a), c.getY(h.face.a), c.getZ(h.face.a)]; expect(r).toBeGreaterThan(3 * Math.max(g, b));
    for (const s of [1, -1]) expect(dessus(u + s * (l / 2 + 0.4)), 'à côté').toBeUndefined();
  });

  it('passé la portée des vitrines, un fond ferme le trou un mètre derrière la façade', () => {
    for (const v of glaces) for (const z of [0.6, 1.6, 3]) { const h = vise(loin, [NU - 3, v, z], [1, 0, 0]); expect(h, `${v} à ${z} m`).toBeTruthy(); expect(h.distance).toBeGreaterThan(3.9); expect(h.distance).toBeLessThan(4.2); }
  });
});

it('le kiosque du mail arrête le joueur, et son comptoir ouvert se rejoint par la rue', () => {
  const [x, u] = [-83.8, 213.8], K = p.sim.solides.filter(s => s.tag === 'zone-kiosque'), gap = (a, b) => Math.min(...K.map(s => staticGap(s, ...jeu(a, b))));
  for (const d of [0, 2.9, -2.9]) expect(gap(x + d, u)).toBe(0);
  for (let v = 207; v < u - 1.51 - WALKER_R - 0.05; v += 0.25) expect(p.sim.solides.every(s => staticGap(s, ...jeu(x, v)) >= WALKER_R), `devant, ${v}`).toBe(true);
  // le fond du comptoir est en retrait de sa joue
  const fond = vise(tout, [x - 0.6, u - 4, 1.55], [0, 1, 0]).distance, joue = vise(tout, [x + 2, u - 4, 1.55], [0, 1, 0]).distance; expect(joue).toBeCloseTo(2.75, 1); expect(fond - joue).toBeGreaterThan(0.4);
});
