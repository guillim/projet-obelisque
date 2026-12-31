// T1249 : en descendant une pente, le sol entre la caméra et le joueur est plus haut que lui ; l'ouverture du décor ne doit pas
// l'effacer (la rue Foyatier montrait le ciel sous les pieds du joueur). Une barrière au-dessus du sol s'ouvre toujours.
import { afterEach, expect, it } from 'vitest';
import * as THREE from 'three';
import { fermerZone, groundAt, ouvrirZone, type SolidShape } from '@shared/world';
import { boiteAire, zoneOuverte } from '@shared/zones';
import { partDevant, regarderDevant } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';

const NOM = 'pente-essai', N = 61, L = 400, H = 800;
afterEach(() => { if (zoneOuverte(NOM)) fermerZone(NOM, -2); });

it('dos à la montée : une barrière s’ouvre, le sol reste plein', () => {
  const mur: SolidShape = { kind: 'box', x: 333, y: 0, hw: 0.1, hh: 6, z: 20, tag: 'essai' };
  ouvrirZone({ nom: NOM, pietons: true, aire: [boiteAire([330, 0, 30, 30])], solides: [mur], trottoirs: [],
    relief: { x0: 300, y0: -30, pas: 1, nx: N, ny: N, cap: 0, z: Array.from({ length: N * N }, (_, k) => 50 * (k % N)) } }, -2);
  // le joueur descend vers -x, la caméra derrière lui, 5 m plus haut sur la pente
  const jx = 330, cx = 335, sol = groundAt(jx, 0), camera = new THREE.PerspectiveCamera(60, L / H, 0.1, 500);
  camera.position.set(cx, groundAt(cx, 0) + 1.6, 0); camera.lookAt(jx, sol + 1, 0);
  viserSujet(jx, sol, 0, 0.3, 0.3);
  for (let i = 0; i < 90; i++) regarderDevant(camera, 1 / 60, L, H);
  const part = (x: number, haut: number) => {
    const p = new THREE.Vector3(x, groundAt(x, 0) + haut, 0), prof = -p.clone().applyMatrix4(camera.matrixWorldInverse).z; p.project(camera);
    return partDevant((p.x + 1) / 2 * L, (p.y + 1) / 2 * H, prof);
  };
  for (let x = 331; x < 334.5; x += 0.1) for (const h of [0, 0.15]) expect(part(x, h), `sol en ${x.toFixed(1)}`).toBe(0);
  expect(part(333, 3)).toBeGreaterThan(0.9);
});
