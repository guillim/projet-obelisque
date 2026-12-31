// T788 (B1240) : le palais du lointain et son voisinage tiennent la place de ceux du lieu `bourbon` : à l'ouverture, rien ne saute.
import './faux-page';
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { SH } from '../src/soleil';
import { OSM_REF } from '@shared/map-data';
import { CARTE_N } from '../src/decor/arbres-loin';
import { buildLointain, CARTES_MASSIFS, PALAIS_RIVE, RIVE_OUEST } from '../src/lointain';

const py = (await import('../../tools/lieux/commun/bourbon_portique.py?raw')).default as string;
/** Valeurs d'une ligne `A, B = 1, 2` ou `A = (1, 2)` du dessin du vrai palais. */
const lire = (nom: string) => new RegExp(`^${nom} = \\(?([^)#\\n]+)`, 'm').exec(py)![1].split(',').map(Number);
let S: [number, number, number][];
beforeAll(() => { const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY);
  const p = (scene.getObjectByName('lointain-ville') as THREE.Mesh).geometry.attributes.position; S = Array.from({ length: p.count }, (_, k) => [p.getX(k), -p.getZ(k), p.getY(k)]); });
const dans = (x0: number, x1: number, y0: number, y1: number) => S.filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);

it('cotes : celles du palais de `bourbon`', () => {
  const [x0, x1, nord, axe, fond, sud] = lire('X0, X1, NORD, AXE, FOND, SUD'), [sol, archi, frise, , egout, faite] = lire('SOL, ARCHI, FRISE, CORNICHE, EGOUT, FAITE'), Q = PALAIS_RIVE;
  expect([...Q.x, Q.y[1], Q.axe, Q.fond, Q.y[0]]).toEqual([x0, x1, nord, axe, fond, sud]);
  expect([Q.sol, Q.archi, Q.frise, Q.egout, Q.faite]).toEqual([sol, archi, frise, egout, faite]);
  lire('COLONNES').forEach((x, k) => expect(Math.abs(Q.colonnes[0] + k * Q.colonnes[1] - x)).toBeLessThan(0.1));
});
it('géométrie : le fronton a la largeur et le faîte du vrai, et rien ne reste à l\'ancienne place ni ne dépasse derrière', () => {
  const haut = dans(-60, 60, -417, -395).filter(q => q[2] > 20 && q[2] < 27.5), X = haut.map(q => q[0]);
  expect(Math.min(...X)).toBeCloseTo(-19.9 - 0.75, 1); expect(Math.max(...X)).toBeCloseTo(21.5 + 0.75, 1); expect(Math.max(...haut.map(q => q[2]))).toBeCloseTo(27.4, 2);
  // l'ancien palais était entre y = -374 et -350
  expect(dans(-62, 62, -379, -350.5).filter(q => q[2] > 1).length).toBe(0);
  // derrière, avant le rang de -528, rien de plus haut que les murs nus
  expect(Math.max(...dans(-58, 62, -527, -417).map(q => q[2]))).toBeLessThan(19.6);
});
it('à l\'ouest, la rive en biais : plus de façade au bord du quai droit, dix platanes le long de l\'oblique', () => {
  expect(dans(-250, -70, -430, -350.5).filter(q => q[2] > 3).length).toBe(0);
  const [[ax, ay], [bx, by]] = RIVE_OUEST.arbres; let n = 0;
  for (let k = 0; k < CARTES_MASSIFS.length; k += CARTE_N) { const x = CARTES_MASSIFS[k], y = CARTES_MASSIFS[k + 1]; if (x < ax - 160 || x > ax + 6 || y > -350 || y < -440) continue;
    n++; expect(Math.abs(y - (ay + (by - ay) * (x - ax) / (bx - ax)))).toBeLessThan(6); }
  expect(n).toBe(10);
});
